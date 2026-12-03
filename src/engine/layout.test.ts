import test from "node:test";
import assert from "node:assert/strict";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardView } from "../components/DashboardView";
import { Navigation } from "../components/Navigation";
import { ClimateChartsPanel } from "../components/ClimateChartsPanel";
import { createExecutiveSeedState } from "./seedData";
import {
  evaluateAssetExposure,
  evaluateWeatherSeverity,
  generateLiveAlerts,
  WEATHER_PRESETS,
} from "./weatherEngine";

test("the redesigned dashboard renders every scenario and keeps the original animated monitor", () => {
  const state = createExecutiveSeedState();
  for (const preset of WEATHER_PRESETS) {
    const weather = preset.conditions;
    const html = renderToStaticMarkup(
      createElement(DashboardView, {
        company: state.company,
        weather,
        thresholds: state.thresholds,
        evaluation: evaluateWeatherSeverity(
          weather,
          state.thresholds,
          state.company.floorElevationM,
        ),
        exposure: evaluateAssetExposure(
          state.assets,
          weather,
          state.company,
          state.thresholds,
        ),
        alerts: generateLiveAlerts({ ...state, weather }),
        checklist: [],
        animationsEnabled: true,
        onToggleAnimations() {},
        onWeatherChange() {},
        onNavigate() {},
        onToggleTaskDone() {},
        onAddTipToChecklist: () => true,
        onOpenActionModal() {},
      }),
    );
    assert.ok(html.includes('data-testid="weather-event-monitor"'), preset.id);
    assert.ok(html.includes("<canvas"), preset.id);
    assert.ok(html.includes("Régua hidrométrica"), preset.id);
    assert.ok(html.includes("Cadastre as primeiras ações"), preset.id);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
    assert.ok(!html.includes("NaN"), preset.id);
  }
});

test("navigation respects each plan and counts only unread notifications", () => {
  for (const plan of ["basic", "prevention", "operations"] as const) {
    const html = renderToStaticMarkup(
      createElement(Navigation, {
        plan,
        section: "alerts",
        severity: "critical",
        unreadCount: 2,
        inert: false,
        onNavigate() {},
        onOpenNotifications() {},
      }),
    );
    assert.ok(html.includes("Abrir notificações (2 não lidas)"));
    assert.equal(html.includes(">Painel</span>"), plan !== "basic");
    assert.equal(html.includes(">Assistente</span>"), plan === "operations");
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  }
});

test("hydrology chart separates references above six metres and uses unique gradient IDs", () => {
  const state = createExecutiveSeedState();
  const props = {
    weather: state.weather,
    thresholds: { ...state.thresholds, riverAttentionM: 7, riverCriticalM: 10 },
    severity: "normal" as const,
    floorElevationM: 8,
    exposure: evaluateAssetExposure(
      [],
      state.weather,
      state.company,
      state.thresholds,
    ),
  };
  const html = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(ClimateChartsPanel, props),
      createElement(ClimateChartsPanel, props),
    ),
  );
  const floorY = Number(
    html.match(/<text[^>]*y="([\d.]+)"[^>]*>Piso<\/text>/)?.[1],
  );
  const criticalY = Number(
    html.match(/<text[^>]*y="([\d.]+)"[^>]*>Crítico<\/text>/)?.[1],
  );
  assert.ok(
    floorY > criticalY,
    "The floor and critical references must remain separate",
  );
  const ids = [...html.matchAll(/<linearGradient id="([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.equal(ids.length, 4);
  assert.equal(new Set(ids).size, ids.length);
});
