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

/** F07: el body lleva el fondo oscuro propio de cada tema (casi negro
    tintado en oscuro, oscuro profundo de la paleta en claro); el marco
    e interior usan el background de tema. */
const MAIN_BG: Record<Theme, Record<Mode, string>> = {
  cyberpunk: { dark: "rgb(5, 5, 14)", light: "rgb(13, 15, 26)" },
  void: { light: "rgb(8, 12, 28)", dark: "rgb(2, 3, 7)" },
  matrix: { light: "rgb(3, 26, 3)", dark: "rgb(0, 4, 0)" },
  bubblegum: { light: "rgb(26, 16, 22)", dark: "rgb(8, 17, 23)" },
  doom: { light: "rgb(22, 22, 24)", dark: "rgb(9, 9, 9)" },
  claude: { light: "rgb(30, 28, 22)", dark: "rgb(12, 12, 11)" },
  bladerunner: { light: "rgb(14, 10, 28)", dark: "rgb(7, 4, 2)" },
};
const FRAME_BG: Record<Theme, Record<Mode, string>> = {
  cyberpunk: { dark: "rgb(12, 12, 29)", light: "rgb(248, 249, 250)" },
  void: { light: "rgb(248, 250, 255)", dark: "rgb(6, 8, 16)" },
  matrix: { light: "rgb(236, 255, 236)", dark: "rgb(1, 8, 1)" },
  bubblegum: { light: "rgb(246, 230, 238)", dark: "rgb(18, 36, 46)" },
  doom: { light: "rgb(204, 204, 204)", dark: "rgb(26, 26, 26)" },
  claude: { light: "rgb(250, 249, 245)", dark: "rgb(30, 30, 28)" },
  bladerunner: { light: "rgb(236, 230, 218)", dark: "rgb(18, 11, 6)" },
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

test("body uses the theme backdrop, frame matches the theme background", async ({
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
        const expected = FRAME_BG[theme][mode];
        const label = `${theme} ${mode} at ${width}px`;
        expect(measured.bodyBg, `${label}: body bg`).toBe(MAIN_BG[theme][mode]);
        expect(measured.frameBg, `${label}: frame bg`).toBe(expected);
        // Interior liso: sin radiales ni viñeta.
        expect(measured.frameImage, `${label}: background-image`).toBe("none");
        expect(measured.frameShadow, `${label}: box-shadow`).toBe("none");
        // No new masking/filter layers on the frame.
        expect(measured.frameFilter, `${label}: filter`).toBe("none");
        expect(measured.frameMask, `${label}: mask-image`).toBe("none");
        // Theme text stays readable on the theme background.
        expect(
          contrast(measured.frameBg, measured.bodyText),
          `${label}: text contrast`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test("scroll fades keep size and fade from the theme background", async ({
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
          const expected = FRAME_BG[theme][mode];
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
            // Gradient origin (color-stop) matches the theme background.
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

test("privacy frame matches the theme without fades", async ({ page }) => {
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
        const expected = FRAME_BG[theme][mode];
        const label = `privacy ${theme} ${mode} at ${width}px`;
        expect(measured.bodyBg, `${label}: body bg`).toBe(MAIN_BG[theme][mode]);
        expect(measured.frameBg, `${label}: frame bg`).toBe(expected);
        expect(measured.frameImage, `${label}: background-image`).toBe("none");
        expect(measured.frameShadow, `${label}: box-shadow`).toBe("none");
        // F06: non-dual padding keeps content off the frame edge with no
        // distinct background seam (inner has no own bg or border).
        const inner = await page.evaluate(() => {
          const frame = document.querySelector<HTMLElement>(
            "main.main-layout > div",
          );
          if (!frame) throw new Error("Main frame is missing");
          const pane = frame.firstElementChild;
          if (!(pane instanceof HTMLElement))
            throw new Error("Non-dual pane is missing");
          const paneStyle = getComputedStyle(pane);
          return {
            paddingTop: Number.parseFloat(paneStyle.paddingTop),
            paneBg: paneStyle.backgroundColor,
            paneBorder: paneStyle.borderTopWidth,
          };
        });
        expect(inner.paddingTop, `${label}: non-dual padding`).toBeGreaterThan(
          0,
        );
        expect(inner.paneBg, `${label}: non-dual bg seam`).toBe(
          "rgba(0, 0, 0, 0)",
        );
        expect(inner.paneBorder, `${label}: non-dual border`).toBe("0px");
      }
    }
  }
});

test("F08 footer top border returns in <60rem", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const measured = await page.evaluate(() => {
      const footer = document.querySelector<HTMLElement>("body > footer");
      const header = document.querySelector<HTMLElement>("body > header");
      if (!footer || !header) throw new Error("Mobile chrome is missing");
      const footerPanels = Array.from(
        footer.querySelectorAll<HTMLElement>(".nav-panel"),
      );
      if (footerPanels.length === 0)
        throw new Error("Footer nav-panel is missing");
      const footerStyle = getComputedStyle(footerPanels[0]);
      // Resuelve var(--border) a rgb computable para comparar el color.
      const probe = document.createElement("div");
      probe.style.cssText = "position:absolute;border:1px solid var(--border);";
      document.body.appendChild(probe);
      const expectedBorder = getComputedStyle(probe).borderTopColor;
      probe.remove();
      const nameCard = header.querySelector<HTMLElement>("div.nav-panel");
      const nav = header.querySelector<HTMLElement>("nav.nav-panel");
      if (!nameCard || !nav) throw new Error("Header panels are missing");
      return {
        footerCount: footerPanels.length,
        footerTop: footerStyle.borderTopWidth,
        footerTopColor: footerStyle.borderTopColor,
        footerBottom: footerStyle.borderBottomWidth,
        expectedBorder,
        headerTop: getComputedStyle(nameCard).borderTopWidth,
        navTop: getComputedStyle(nav).borderTopWidth,
        headerDisplay: getComputedStyle(header).display,
        footerDisplay: getComputedStyle(footer).display,
      };
    });
    const label = `F08 at ${width}px`;
    // Sin líneas dobles: el footer monta un solo nav-panel.
    expect(measured.footerCount, `${label}: single footer panel`).toBe(1);
    expect(measured.footerTop, `${label}: footer border-top`).toBe("1px");
    expect(measured.footerTopColor, `${label}: footer border color`).toBe(
      measured.expectedBorder,
    );
    // El borde inferior queda contra el borde de pantalla.
    expect(measured.footerBottom, `${label}: footer border-bottom`).toBe("1px");
    // Header intacto: NameCard siempre con top; el nav lo pierde solo bajo
    // 30rem por el apilado vertical (regla max-29.9375rem sin tocar).
    expect(measured.headerTop, `${label}: header top`).toBe("1px");
    expect(measured.navTop, `${label}: header nav top`).toBe(
      width < 479 ? "0px" : "1px",
    );
    expect(measured.headerDisplay, `${label}: header visible`).not.toBe("none");
    expect(measured.footerDisplay, `${label}: footer visible`).not.toBe("none");
  }

  // Desktop intacto: marco F06/F07 con borde y chrome desktop sin cambios.
  await page.setViewportSize({ width: 1440, height: 900 });
  const desktop = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>("main.main-layout > div");
    if (!frame) throw new Error("Main frame is missing");
    const footer = document.querySelector<HTMLElement>("body > footer");
    if (!footer) throw new Error("Mobile chrome is missing");
    const socialPanel = document
      .querySelector<HTMLElement>(
        'body > div.fixed .nav-panel a[target="_blank"]',
      )
      ?.closest<HTMLElement>(".nav-panel");
    if (!socialPanel) throw new Error("Desktop social panel is missing");
    const socialStyle = getComputedStyle(socialPanel);
    return {
      frameBorder: getComputedStyle(frame).borderTopWidth,
      footerDisplay: getComputedStyle(footer).display,
      socialTop: socialStyle.borderTopWidth,
      socialBottom: socialStyle.borderBottomWidth,
    };
  });
  expect(desktop.frameBorder, "F08 desktop: frame border").toBe("1px");
  expect(desktop.footerDisplay, "F08 desktop: footer hidden").toBe("none");
  expect(desktop.socialTop, "F08 desktop: social top").toBe("1px");
  expect(desktop.socialBottom, "F08 desktop: social bottom").toBe("1px");
});

test("F06 frame border only at >=60rem", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const cases = [
    { width: 390, border: "0px", chrome: "mobile", panelLeft: "0px" },
    { width: 768, border: "0px", chrome: "mobile", panelLeft: "1px" },
    { width: 1024, border: "1px", chrome: "desktop", panelLeft: "1px" },
    { width: 1440, border: "1px", chrome: "desktop", panelLeft: "1px" },
  ] as const;

  for (const { width, border, chrome, panelLeft } of cases) {
    await page.setViewportSize({ width, height: 900 });
    const measured = await page.evaluate(() => {
      const frame = document.querySelector<HTMLElement>(
        "main.main-layout > div",
      );
      if (!frame) throw new Error("Main frame is missing");
      const frameStyle = getComputedStyle(frame);
      const header = document.querySelector<HTMLElement>("body > header");
      const footer = document.querySelector<HTMLElement>("body > footer");
      if (!header || !footer) throw new Error("Mobile chrome is missing");
      const headerPanel = header.querySelector<HTMLElement>(".nav-panel");
      const footerPanel = footer.querySelector<HTMLElement>(".nav-panel");
      if (!headerPanel || !footerPanel)
        throw new Error("nav-panel chrome is missing");
      const headerPanelStyle = getComputedStyle(headerPanel);
      const sidebar = document.querySelector<HTMLElement>(".dual-sidebar");
      const contentPanel =
        document.querySelector<HTMLElement>(".content-panel");
      const nameCardPanel = document
        .querySelector<HTMLElement>("body > div.fixed .nav-panel h1")
        ?.closest<HTMLElement>(".nav-panel");
      const socialPanel = document
        .querySelector<HTMLElement>(
          'body > div.fixed .nav-panel a[target="_blank"]',
        )
        ?.closest<HTMLElement>(".nav-panel");
      return {
        borderTop: frameStyle.borderTopWidth,
        borderRight: frameStyle.borderRightWidth,
        borderBottom: frameStyle.borderBottomWidth,
        borderLeft: frameStyle.borderLeftWidth,
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        headerTop: header.getBoundingClientRect().top,
        headerBottom: header.getBoundingClientRect().bottom,
        headerHeight: header.getBoundingClientRect().height,
        footerTop: footer.getBoundingClientRect().top,
        footerHeight: footer.getBoundingClientRect().height,
        mainTop: document
          .querySelector<HTMLElement>("main.main-layout")!
          .getBoundingClientRect().top,
        headerDisplay: getComputedStyle(header).display,
        footerDisplay: getComputedStyle(footer).display,
        // nav-panel intact: 1px top/bottom, 0px left/right, no radius.
        panelBorderTop: headerPanelStyle.borderTopWidth,
        panelBorderLeft: headerPanelStyle.borderLeftWidth,
        panelRadius: headerPanelStyle.borderRadius,
        nameRight: nameCardPanel?.getBoundingClientRect().right ?? null,
        socialRight: socialPanel?.getBoundingClientRect().right ?? null,
        sidebarRight: sidebar?.getBoundingClientRect().right ?? null,
        seam:
          sidebar && contentPanel
            ? contentPanel.getBoundingClientRect().left -
              sidebar.getBoundingClientRect().right
            : null,
      };
    });
    const label = `F06 at ${width}px`;
    expect(measured.borderTop, `${label}: border-top`).toBe(border);
    expect(measured.borderRight, `${label}: border-right`).toBe(border);
    expect(measured.borderBottom, `${label}: border-bottom`).toBe(border);
    expect(measured.borderLeft, `${label}: border-left`).toBe(border);
    expect(
      measured.scrollWidth,
      `${label}: no horizontal overflow`,
    ).toBeLessThanOrEqual(measured.viewportWidth + 1);
    // nav-panel: 1px arriba/abajo siempre; laterales solo donde el panel
    // flota (>=30rem), a ras de viewport (<30rem) no hay borde lateral.
    expect(measured.panelBorderTop, `${label}: nav-panel top`).toBe("1px");
    expect(measured.panelBorderLeft, `${label}: nav-panel left`).toBe(
      panelLeft,
    );
    expect(measured.panelRadius, `${label}: nav-panel radius`).toBe("0px");
    if (chrome === "mobile") {
      // Separation comes from the fixed header/footer, not the frame.
      expect(measured.headerDisplay, `${label}: header visible`).not.toBe(
        "none",
      );
      expect(measured.footerDisplay, `${label}: footer visible`).not.toBe(
        "none",
      );
      expect(measured.headerHeight, `${label}: header height`).toBeGreaterThan(
        0,
      );
      expect(measured.footerHeight, `${label}: footer height`).toBeGreaterThan(
        0,
      );
      expect(
        measured.mainTop,
        `${label}: main below header`,
      ).toBeGreaterThanOrEqual(measured.headerBottom - 1);
      expect(measured.footerTop, `${label}: footer below main`).toBeGreaterThan(
        measured.mainTop,
      );
    } else {
      // --sidebar-width formula holds in both desktop bands (60-80, >=80).
      expect(measured.nameRight, `${label}: nameCard edge`).not.toBeNull();
      expect(
        Math.abs(measured.nameRight! - measured.sidebarRight!),
        `${label}: nameCard to sidebar`,
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(measured.socialRight! - measured.sidebarRight!),
        `${label}: socials to sidebar`,
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(measured.seam!),
        `${label}: column seam`,
      ).toBeLessThanOrEqual(1);
    }
  }
});
