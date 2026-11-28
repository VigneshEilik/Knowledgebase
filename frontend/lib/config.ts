export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Knowbase";
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const MAX_UPLOAD_MB = 10;
export const ACCEPTED_FILES = ".pdf,.docx,.xlsx,.xlsm,.csv";
