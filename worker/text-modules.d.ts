// Cho phép import file .gs dưới dạng chuỗi (quy tắc "Text" trong wrangler.jsonc).
declare module '*.gs' {
  const content: string;
  export default content;
}
