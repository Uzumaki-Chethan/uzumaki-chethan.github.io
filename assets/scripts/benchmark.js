// Seed 1, against vehicle-actuated control. Percentages use the unrounded measurements.
const scenarios = {
  Light: { adaptive: 1.6, baseline: 1.7, reduction: 7.1, served: 240 },
  Balanced: { adaptive: 3.0, baseline: 3.7, reduction: 17.8, served: 456 },
  "Normal day": { adaptive: 3.6, baseline: 26.1, reduction: 86.2, served: 682 },
  Heavy: { adaptive: 4.0, baseline: 12.1, reduction: 66.5, served: 888 },
  Extreme: { adaptive: 7.0, baseline: 19.4, reduction: 64.1, served: 1200 },
  "Rush hour": { adaptive: 9.9, baseline: 23.8, reduction: 58.4, served: 920 },
  "North heavy": {
    adaptive: 4.6,
    baseline: 10.8,
    reduction: 57.0,
    served: 513,
  },
  "South heavy": {
    adaptive: 4.2,
    baseline: 10.8,
    reduction: 61.5,
    served: 468,
  },
  "East heavy": { adaptive: 4.2, baseline: 11.1, reduction: 61.9, served: 513 },
  "West heavy": { adaptive: 4.4, baseline: 12.1, reduction: 63.8, served: 525 },
  Accident: { adaptive: 4.5, baseline: 27.6, reduction: 83.8, served: 641 },
  Emergency: { adaptive: 4.5, baseline: 28.8, reduction: 84.5, served: 497 },
  Rain: { adaptive: 3.6, baseline: 25.4, reduction: 85.7, served: 658 },
};
const selector = document.querySelector("#scenario");
function displayScenario() {
  const row = scenarios[selector.value];
  document.querySelector("#delta").textContent = row.reduction.toFixed(1) + "%";
  document.querySelector("#base-value").textContent =
    row.baseline.toFixed(1) + " s";
  document.querySelector("#twin-value").textContent =
    row.adaptive.toFixed(1) + " s";
  document.querySelector("#served").textContent =
    row.served.toLocaleString("en-US");
  document.querySelector(".adaptive").style.width = 100 - row.reduction + "%";
}
selector.addEventListener("change", displayScenario);
displayScenario();
