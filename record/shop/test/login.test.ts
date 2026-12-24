import { expect, test } from "bun:test";
import { Session } from "../src/auth/session";

test("a user has a token after signing in", async () => {
  const session = new Session("ada");
  await session.signIn();
  expect(session.token?.value).toBe("token-for-ada");
});
