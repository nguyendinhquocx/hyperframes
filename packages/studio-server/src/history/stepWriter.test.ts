// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileContentVersion, identifyFileWrite, onFileWritten } from "../helpers/fileVersion";
import { createHistoryHarness, you } from "./__fixtures__/projectHistoryHarness";

const { project, reset } = createHistoryHarness();
const stops: (() => void)[] = [];
afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  await reset();
});

it("an undo tells each file it changed once its bytes are in place, with its receipt", async () => {
  const { history, write } = await project({ "page.html": "before" });
  write("page.html", "after");
  write("added.css", "new");
  const step = await history.claim(you, "Edit", ["page.html", "added.css"]);

  const heard: unknown[] = [];
  stops.push(
    onFileWritten((path) => {
      const text = existsSync(path) ? readFileSync(path, "utf8") : null;
      const receipt = text === null ? null : identifyFileWrite(path, fileContentVersion(text));
      heard.push([basename(path), text, receipt?.writeToken]);
    }),
  );
  await history.undo(step!.id, { who: you, writeToken: "tab" });

  expect(heard).toHaveLength(2);
  expect(heard).toEqual(
    expect.arrayContaining([
      ["page.html", "before", "tab"],
      ["added.css", null, undefined],
    ]),
  );
});
