import i18n from "./i18n";
import { initI18n } from "./i18n";
import { initWorker, terminateWorker } from "./state";
import { initUI, updateUI } from "./ui";
import "./index.css";

async function main(): Promise<void> {
  await initI18n();
  initWorker();
  initUI(document.getElementById("app")!);

  i18n.on("languageChanged", () => {
    updateUI();
  });

  window.addEventListener("beforeunload", () => {
    terminateWorker();
  });
}

main();
