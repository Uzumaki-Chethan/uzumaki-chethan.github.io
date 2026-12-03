const copyButton = document.querySelector(".copy");
const copyLabel = copyButton.querySelector("span");
const statusText = document.querySelector("#copy-status");
const email = document.querySelector(".contact-email").textContent;
let resetCopy;
copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(email);
    copyLabel.textContent = "Copied";
    statusText.textContent = "Email address copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(".contact-email"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyLabel.textContent = "Email selected";
    statusText.textContent = "Email address selected for manual copying.";
  }
  clearTimeout(resetCopy);
  resetCopy = setTimeout(() => {
    copyLabel.textContent = "Copy email";
    statusText.textContent = "";
  }, 2600);
});

const sectionLinks = [...document.querySelectorAll('.header nav a[href^="#"]')];
if (sectionLinks.length) {
  let queued = false;
  const markSection = () => {
    const position = innerHeight * 0.36;
    const active = sectionLinks.find((link) => {
      const box = document.querySelector(link.hash).getBoundingClientRect();
      return box.top <= position && box.bottom > position;
    });
    for (const link of sectionLinks) {
      if (link === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    queued = false;
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) requestAnimationFrame(markSection);
      queued = true;
    },
    { passive: true },
  );
  markSection();
}
