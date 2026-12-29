/** @jest-environment node */
import { GET } from "@/app/status/route";

describe("GET /status", () => {
  it("answers 200 and is never cached, so each probe reaches the server", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
