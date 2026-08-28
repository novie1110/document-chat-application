import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_FILE_BYTES,
} from "@/lib/constants";

export function validateUpload(file: File) {
  if (file.size === 0) {
    return "The file is empty.";
  }

  if (file.size > MAX_FILE_BYTES) {
    return `Files must be under ${Math.floor(MAX_FILE_BYTES / (1024 * 1024))}MB on the Hobby plan.`;
  }

  const name = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) =>
    name.endsWith(ext),
  );
  const hasAllowedMime = ALLOWED_MIME_TYPES.includes(
    file.type as (typeof ALLOWED_MIME_TYPES)[number],
  );

  if (!hasAllowedExtension && !hasAllowedMime) {
    return "Please upload a PDF, TXT, or Markdown file.";
  }

  return null;
}

export function titleFromFilename(filename: string) {
  return filename.replace(/\.[^.]+$/, "").slice(0, 60) || "New conversation";
}

export function titleFromQuestion(text: string) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return null;
  return compact.length > 56 ? `${compact.slice(0, 56)}…` : compact;
}
