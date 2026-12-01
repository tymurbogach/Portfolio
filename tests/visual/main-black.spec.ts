import { expect, test, type Page } from "@playwright/test";

const WIDTHS = [390, 768, 1024, 1440];
const THEMES = [
  "cyberpunk",
  "void",
  "matrix",
  "bubblegum",
  "doom",
  "claude",
  "bladerunner",
] as const;
type Theme = (typeof THEMES)[number];
type Mode = "dark" | "light";

/** F05 matrix: black in dark modes, theme background in light modes (F04). */
const MAIN_BG: Record<Theme, Record<Mode, string>> = {
  cyberpunk: { dark: "rgb(0, 0, 0)", light: "rgb(248, 249, 250)" },
  void: { light: "rgb(248, 250, 255)", dark: "rgb(0, 0, 0)" },
  matrix: { light: "rgb(236, 255, 236)", dark: "rgb(0, 0, 0)" },
  bubblegum: { light: "rgb(246, 230, 238)", dark: "rgb(0, 0, 0)" },
  doom: { light: "rgb(204, 204, 204)", dark: "rgb(0, 0, 0)" },
  claude: { light: "rgb(250, 249, 245)", dark: "rgb(0, 0, 0)" },
  bladerunner: { light: "rgb(236, 230, 218)", dark: "rgb(0, 0, 0)" },
};

const MODES: Mode[] = ["dark", "light"];

async function applyVariant(page: Page, theme: Theme, mode: Mode) {
  await page.evaluate(
    ([nextTheme, nextMode]) => {
      const root = document.documentElement;
      if (nextTheme === "cyberpunk") root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", nextTheme);
      // Cyberpunk owns :root (dark default); .dark is its LIGHT override.
      const needsDark =
        nextTheme === "cyberpunk" ? nextMode === "light" : nextMode === "dark";
      root.classList.toggle("dark", needsDark);
    },
    [theme, mode] as const,
  );
}

function luminance(rgb: string): number {
  const channels = rgb
    .match(/\d+(\.\d+)?/g)!
    .slice(0, 3)
    .map(Number)
    .map((value) => {
      const normalized = value / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/stats", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ visitors: 0 }),
    }),
  );
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ message: "" }),
    }),
  );
  await page.route(/umami|analytics/, (route) => route.abort());
});

test("frame and body match the F04 matrix with readable text", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of THEMES) {
      for (const mode of MODES) {
        await applyVariant(page, theme, mode);
        const measured = await page.evaluate(() => {
          const frame = document.querySelector<HTMLElement>(
            "main.main-layout > div",
          );
          if (!frame) throw new Error("Main frame is missing");
          const frameStyle = getComputedStyle(frame);
          return {
            frameBg: frameStyle.backgroundColor,
            frameImage: frameStyle.backgroundImage,
            frameShadow: frameStyle.boxShadow,
            frameFilter: frameStyle.filter,
            frameMask: frameStyle.maskImage,
            bodyBg: getComputedStyle(document.body).backgroundColor,
            bodyText: getComputedStyle(document.body).color,
          };
        });
        const expected = MAIN_BG[theme][mode];
        const label = `${theme} ${mode} at ${width}px`;
        expect(measured.frameBg, `${label}: frame bg`).toBe(expected);
        expect(measured.bodyBg, `${label}: body bg`).toBe(expected);
        // No radials or vignette remain on the frame.
        expect(measured.frameImage, `${label}: background-image`).toBe("none");
        expect(measured.frameShadow, `${label}: box-shadow`).toBe("none");
        // No new masking/filter layers on the frame.
        expect(measured.frameFilter, `${label}: filter`).toBe("none");
        expect(measured.frameMask, `${label}: mask-image`).toBe("none");
        // F04 contrast holds on the real page.
        expect(
          contrast(measured.frameBg, measured.bodyText),
          `${label}: text contrast`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test("scroll fades keep size and fade from the matrix background", async ({
  page,
}) => {
  for (const route of ["/", "/resume"]) {
    await page.goto(route, { waitUntil: "networkidle" });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      // laptop:h-12 only applies at >=80rem (1280px).
      const topRem = width >= 1280 ? 3 : 1.5;
      for (const theme of THEMES) {
        for (const mode of MODES) {
          await applyVariant(page, theme, mode);
          const expected = MAIN_BG[theme][mode];
          for (const position of ["top", "middle", "bottom"] as const) {
            const fades = await page.evaluate((where) => {
              const scroller =
                document.querySelector<HTMLElement>("#content-scroll");
              if (!scroller) throw new Error("Scroller is missing");
              if (where === "top") scroller.scrollTop = 0;
              else if (where === "bottom")
                scroller.scrollTop = scroller.scrollHeight;
              else
                scroller.scrollTop =
                  (scroller.scrollHeight - scroller.clientHeight) / 2;
              const rootFont = Number.parseFloat(
                getComputedStyle(document.documentElement).fontSize,
              );
              return Array.from(
                document.querySelectorAll<HTMLElement>(
                  ".content-panel > div[aria-hidden='true']",
                ),
              ).map((fade) => ({
                image: getComputedStyle(fade).backgroundImage,
                heightPx: Number.parseFloat(getComputedStyle(fade).height),
                rootFont,
              }));
            }, position);
            expect(fades, `${route} fades exist`).toHaveLength(2);
            const label = `${route} ${theme} ${mode} ${width}px ${position}`;
            // Gradient origin (color-stop) matches the matrix background.
            for (const fade of fades) {
              expect(fade.image, `${label}: fade origin`).toContain(expected);
            }
            // Sizes preserved: h-6/laptop:h-12 on top, h-8 on bottom.
            expect(fades[0].heightPx, `${label}: top fade height`).toBeCloseTo(
              topRem * fades[0].rootFont,
              0,
            );
            expect(
              fades[1].heightPx,
              `${label}: bottom fade height`,
            ).toBeCloseTo(2 * fades[1].rootFont, 0);
          }
        }
      }
    }
  }
});

test("privacy frame matches the matrix without fades", async ({ page }) => {
  await page.goto("/privacy", { waitUntil: "networkidle" });
  expect(page.locator("#content-scroll")).toHaveCount(0);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of THEMES) {
      for (const mode of MODES) {
        await applyVariant(page, theme, mode);
        const measured = await page.evaluate(() => {
          const frame = document.querySelector<HTMLElement>(
            "main.main-layout > div",
          );
          if (!frame) throw new Error("Main frame is missing");
          const frameStyle = getComputedStyle(frame);
          return {
            frameBg: frameStyle.backgroundColor,
            frameImage: frameStyle.backgroundImage,
            frameShadow: frameStyle.boxShadow,
            bodyBg: getComputedStyle(document.body).backgroundColor,
          };
        });
        const expected = MAIN_BG[theme][mode];
        const label = `privacy ${theme} ${mode} at ${width}px`;
        expect(measured.frameBg, `${label}: frame bg`).toBe(expected);
        expect(measured.bodyBg, `${label}: body bg`).toBe(expected);
        expect(measured.frameImage, `${label}: background-image`).toBe("none");
        expect(measured.frameShadow, `${label}: box-shadow`).toBe("none");
      }
    }
  }
});
