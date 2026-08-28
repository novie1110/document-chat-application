import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateId,
  isStepCount,
  streamText,
  type UIMessage,
} from "ai";
import { FALLBACK_CHUNK_LIMIT } from "@/lib/constants";
import { chatModel } from "@/lib/ai/model";
import { buildSystemPrompt, capSources, lastUserText } from "@/lib/ai/prompt";
import { buildChatTools } from "@/lib/ai/tools";
import {
  getChat,
  listChatChunks,
  listDocuments,
  replaceChatMessages,
  searchChunks,
  touchChat,
  upsertMessage,
} from "@/lib/db/queries";
import { titleFromQuestion } from "@/lib/files";
import { formatGoogleLog, publicErrorMessage } from "@/lib/public-error";
import { embedQuery } from "@/lib/rag/embed";
import type { ChatUIMessage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const preferredRegion = "iad1";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      messages?: UIMessage[];
      chatId?: string;
      justIngested?: boolean;
    };

    const chatId = body.chatId;
    const incoming = (body.messages ?? []) as ChatUIMessage[];

    if (!chatId) {
      return chatErrorResponse("Missing chat id.");
    }

    const chat = await getChat(chatId);
    if (!chat) {
      return chatErrorResponse("Conversation not found.");
    }

    const lastMessage = incoming[incoming.length - 1];
    if (lastMessage?.role === "user") {
      await upsertMessage(chatId, lastMessage);
      if (chat.title === "New conversation") {
        const title = titleFromQuestion(lastUserText(incoming));
        if (title) await touchChat(chatId, title);
        else await touchChat(chatId);
      } else {
        await touchChat(chatId);
      }
    }

    const documents = await listDocuments(chatId);
    const query = lastUserText(incoming);
    const justIngested = Boolean(body.justIngested);
    let sources =
      documents.length > 0 && query && !justIngested
        ? await searchChunks(chatId, await embedQuery(query))
        : [];

    if (documents.length > 0 && sources.length === 0) {
      sources = await listChatChunks(chatId, FALLBACK_CHUNK_LIMIT);
    }

    sources = capSources(sources);
    const tools = buildChatTools({ chatId, documents });
    const modelMessages = await convertToModelMessages(incoming, {
      tools,
      ignoreIncompleteToolCalls: true,
    });

    const result = streamText({
      model: chatModel(),
      system: buildSystemPrompt({
        documents,
        sources,
        justIngested,
      }),
      messages: modelMessages,
      tools,
      stopWhen: isStepCount(4),
      temperature: 0.2,
      onError: ({ error }) => {
        console.error(formatGoogleLog(error));
        console.error(error);
      },
    });

    return result.toUIMessageStreamResponse({
      originalMessages: incoming,
      generateMessageId: generateId,
      onError: (error) =>
        publicErrorMessage(
          error,
          "The assistant could not answer just now.",
        ),
      onFinish: async ({ messages }) => {
        await replaceChatMessages(chatId, messages as ChatUIMessage[]);
      },
    });
  } catch (error) {
    console.error(error);
    return chatErrorResponse(error);
  }
}

function chatErrorResponse(error: unknown) {
  const errorText = publicErrorMessage(
    error,
    "The assistant could not answer just now.",
  );

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      execute({ writer }) {
        writer.write({ type: "error", errorText });
      },
    }),
  });
}
