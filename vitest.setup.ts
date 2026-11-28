import "dotenv/config";

if (!process.env.DATA_MOCK) {
  process.env.DATA_MOCK = "1";
}
if (!process.env.LLM_MOCK) {
  process.env.LLM_MOCK = "1";
}
