import type { StepCtx, TourStep } from "../types";

const t = (id: string) => `[data-tour="${id}"]`;
const TOGGLE_RIGHT_PANEL = '[aria-label="Toggle Astronia AI panel"]';
const HW_PILL = 'button[aria-label="Hardware Board & Port Selector"]';
const HW_DIALOG = '[role="dialog"][aria-label="Hardware microcontroller and target board"]';
const SECTION = "Develop Workspace";

type ConsoleTab = "serial" | "scope";

/** Opens the bottom console on the requested tab, and restores its previous state afterwards. */
async function showConsole(ctx: StepCtx, tab: ConsoleTab) {
  const wasCollapsed = ctx.isVisible('[aria-label="Open console"]');
  const previous = document
    .querySelector<HTMLElement>('[data-tour^="develop-tab-"][data-active="true"]')
    ?.dataset.tour?.replace("develop-tab-", "") as ConsoleTab | undefined;

  ctx.restoreOnLeave(() => {
    if (previous) ctx.click(t(`develop-tab-${previous}`));
    if (wasCollapsed) ctx.click('[aria-label="Close console"]');
  }, "console");

  ctx.click(t(`develop-tab-${tab}`));
}

const openHardwareDialog = async (ctx: StepCtx) => {
  await ctx.openIfClosed(HW_DIALOG, HW_PILL);
};

const openAiPanel = async (ctx: StepCtx) => {
  await ctx.openIfClosed(t("develop-ai"), TOGGLE_RIGHT_PANEL);
};

export const DEVELOP_STEPS: TourStep[] = [
  {
    id: "develop-sketches",
    section: SECTION,
    workspace: "develop",
    target: t("develop-sketches"),
    union: true,
    placement: "right",
    title: "Sketches Panel",
    what: "The list of your code files, called sketches.",
    use: "You create and organise the programs for your microcontroller here.",
    how: "Click + to create a sketch, click a name to open it, and use the pencil or bin icons to rename or delete it.",
  },
  {
    id: "develop-templates",
    section: SECTION,
    workspace: "develop",
    target: t("develop-templates"),
    union: true,
    placement: "right",
    title: "Templates Panel",
    what: "A list of ready-made example programs, such as Blink.",
    use: "They give you a working starting point instead of a blank file.",
    how: "Click a template and it opens as a new sketch that you can edit and upload.",
  },
  {
    id: "develop-editor",
    section: SECTION,
    workspace: "develop",
    target: t("develop-editor"),
    title: "Code Editor",
    what: "The main area where you write the program for your Astronics Alpha board.",
    use: "Your code controls what the board does, for example blinking an LED or reading a sensor.",
    how: "Click inside and type. Line numbers and colours help you read the code, and Ctrl+Z / Ctrl+Y undo and redo your edits.",
  },
  {
    id: "develop-tabs",
    section: SECTION,
    workspace: "develop",
    target: t("develop-editor-tabs"),
    placement: "bottom",
    title: "Editor Tabs",
    what: "The row of tabs above the editor, one for each open sketch.",
    use: "It lets you keep several files open and move between them.",
    how: "Click a tab to switch to that file.",
  },
  {
    id: "develop-board-button",
    section: SECTION,
    workspace: "develop",
    target: HW_PILL,
    placement: "bottom",
    title: "Hardware & Board Selector",
    what: "The button in the top bar that shows your selected board and connection, for example Astronics Alpha (COM3).",
    use: "It opens the hardware panel where you choose the board and connect to a real one.",
    how: "Click it to open the panel. Next we will look at what is inside.",
  },
  {
    id: "develop-hw-status",
    section: SECTION,
    workspace: "develop",
    scope: "develop-hw",
    target: t("hw-status"),
    union: true,
    placement: "bottom",
    title: "Board and Connection Status",
    what: "The top of the hardware panel shows your active board, its port and baud rate, and whether it is online or running virtually.",
    use: "You can see at a glance whether code goes to a real board or the virtual one.",
    how: "\"Virtual / offline\" means ORBIT simulates the board. \"Online / connected\" means a physical board is attached.",
    before: openHardwareDialog,
  },
  {
    id: "develop-hw-connect",
    section: SECTION,
    workspace: "develop",
    scope: "develop-hw",
    target: t("hw-connect"),
    placement: "bottom",
    title: "Connect Board and Choose Port",
    what: "The button that links ORBIT to a physical board over USB using Web Serial.",
    use: "It lets you pick the serial port of your board so ORBIT can talk to it.",
    how: "Click it and choose your board's port in the browser prompt. Once connected, the same button lets you change the port.",
    before: openHardwareDialog,
  },
  {
    id: "develop-hw-upload",
    section: SECTION,
    workspace: "develop",
    scope: "develop-hw",
    target: t("hw-upload"),
    placement: "bottom",
    title: "Upload Directly to Hardware",
    what: "A button that sends your code straight to the connected physical board.",
    use: "This is how your program actually runs on the real hardware.",
    how: "Connect a board first, then click it to upload the current sketch.",
    before: openHardwareDialog,
  },
  {
    id: "develop-hw-architecture",
    section: SECTION,
    workspace: "develop",
    scope: "develop-hw",
    target: t("hw-architecture"),
    placement: "bottom",
    title: "Target Board Architecture",
    what: "A list of the board types ORBIT can target.",
    use: "ORBIT compiles and uploads your code for the board you select here.",
    how: "Click a board in the list to select it. Pick the one that matches your hardware.",
    before: openHardwareDialog,
  },
  {
    id: "develop-verify-upload",
    section: SECTION,
    workspace: "develop",
    target: ['button[aria-label="Verify Code"]', 'button[aria-label^="Upload to Design workspace"]'],
    union: true,
    placement: "bottom",
    title: "Verify and Upload",
    what: "Two buttons in the top bar. Verify checks your code; Upload sends it to the board.",
    use: "Verify finds compile errors before you run anything. Upload puts the program on the Astronics Alpha board in your Design workspace.",
    how: "Click Verify first and fix any problems it reports, then click Upload.",
  },
  {
    id: "develop-serial-monitor",
    section: SECTION,
    workspace: "develop",
    scope: "develop-console",
    target: t("develop-console"),
    placement: "top",
    title: "Serial Monitor",
    what: "A console at the bottom that shows the messages your board sends back.",
    use: "You use it to see what your program is doing, for example values printed with Serial.println().",
    how: "Open the Serial Monitor tab and watch the output appear. Click Clear to empty it.",
    before: (ctx) => showConsole(ctx, "serial"),
  },
  {
    id: "develop-baud",
    section: SECTION,
    workspace: "develop",
    scope: "develop-console",
    target: t("develop-baud"),
    placement: "top",
    title: "Baud Rate",
    what: "A drop-down at the top of the Serial Monitor that sets the communication speed.",
    use: "The board and the monitor must use the same speed to understand each other.",
    how: "Choose the same value as in your code's Serial.begin(). The default is 115200.",
    before: (ctx) => showConsole(ctx, "serial"),
  },
  {
    id: "develop-serial-input",
    section: SECTION,
    workspace: "develop",
    scope: "develop-console",
    target: t("develop-serial-input"),
    placement: "top",
    title: "Command Input",
    what: "The text box at the bottom of the Serial Monitor.",
    use: "It sends text commands from you to the microcontroller.",
    how: "Type a command and press Enter or click Send. Your program can read it with Serial.",
    before: (ctx) => showConsole(ctx, "serial"),
  },
  {
    id: "develop-plotter",
    section: SECTION,
    workspace: "develop",
    scope: "develop-console",
    target: t("develop-console"),
    placement: "top",
    title: "Serial Plotter",
    what: "The second tab of the console. It draws live graphs of your board's signals, like a small oscilloscope.",
    use: "Graphs make numbers and pulse patterns easier to understand than text.",
    how: "Click the Serial Plotter tab while your simulation runs, and choose which signal each channel shows.",
    before: (ctx) => showConsole(ctx, "scope"),
  },
  {
    id: "develop-ai",
    section: "Astronia AI Assistant",
    workspace: "develop",
    scope: "develop-ai",
    target: t("develop-ai"),
    placement: "left",
    title: "Astronia AI Assistant",
    what: "ORBIT's AI helper, in the panel on the right of the Develop workspace.",
    use: "It writes code from your description and helps you fix problems in your sketch.",
    how: "Write what you need in the prompt box and press Enter. If it asks for a Gemini API key, add one in Settings. Open or close the panel with the panel icon at the top right.",
    before: openAiPanel,
  },
  {
    id: "develop-ai-generate",
    section: "Astronia AI Assistant",
    workspace: "develop",
    scope: "develop-ai",
    target: t("develop-ai-prompt"),
    placement: "left",
    title: "Generate",
    what: "The prompt area that turns your request into code.",
    use: "You describe a program, for example \"blink an LED every second\", and the assistant writes it.",
    how: "Choose Generate, type your request, then press Enter or click the send arrow.",
    before: openAiPanel,
  },
  {
    id: "develop-ai-fix",
    section: "Astronia AI Assistant",
    workspace: "develop",
    scope: "develop-ai",
    target: t("develop-ai-modes"),
    placement: "left",
    title: "Fix Diagnostics",
    what: "The second mode, next to Generate, for problems in your code.",
    use: "It looks at your compiler errors and suggests changes to fix them.",
    how: "Run Verify first, switch to Fix Diagnostics, then send. You can add a short note about what is wrong.",
    before: openAiPanel,
  },
  {
    id: "develop-ai-output",
    section: "Astronia AI Assistant",
    workspace: "develop",
    scope: "develop-ai",
    target: t("develop-ai-output"),
    placement: "left",
    title: "Generated Code Panel",
    what: "The lower part of the assistant panel that shows the code or fixes it produced.",
    use: "You can review the result before it touches your sketch.",
    how: "Read the code, then click Apply to Editor if you want to use it.",
    before: openAiPanel,
  },
];
