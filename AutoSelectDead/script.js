const SUPABASE_URL = "https://oatzmxnwcrckswjejgmu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_DOMvfBr5fJ9xrXtfjLB0rA_zhDVnyjo";
const PLAYER_ID_STORAGE_KEY = "draft-deadlock-player-id";
const SESSION_STORAGE_KEY = "draft-deadlock-session";
const ROOM_META_STORAGE_KEY = "draft-deadlock-room-meta";
const localPlayerId = getOrCreateLocalPlayerId();
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    headers: {
      "x-player-id": localPlayerId,
    },
  },
});

const championRoster = [
  "abrams",
  "apollo",
  "bebop",
  "billy",
  "calico",
  "celeste",
  "drifter",
  "dynamo",
  "graves",
  "grey-talon",
  "haze",
  "holliday",
  "infernus",
  "ivy",
  "kelvin",
  "lady-geist",
  "lash",
  "mcginnis",
  "mina",
  "mirage",
  "mo-and-krill",
  "paige",
  "paradox",
  "pocket",
  "rem",
  "seven",
  "shiv",
  "silver",
  "sinclair",
  "the-doorman",
  "venator",
  "victor",
  "vindicta",
  "viscous",
  "vyper",
  "warden",
  "wraith",
  "yamato",
];

const champions = championRoster.map((slug) => ({
  id: slug,
  name: formatChampionName(slug),
  image: `assets/characters/${slug}.png`,
}));

const TURN_DURATION_SECONDS = 30;

const draftOrder = [
  { action: "ban", team: "blue", phase: "Ban 1" },
  { action: "ban", team: "red", phase: "Ban 1" },

  { action: "pick", team: "blue", phase: "Pick 1" },
  { action: "pick", team: "red", phase: "Pick 1" },

  { action: "pick", team: "red", phase: "Pick 2" },
  { action: "pick", team: "blue", phase: "Pick 2" },

  { action: "pick", team: "blue", phase: "Pick 3" },
  { action: "pick", team: "red", phase: "Pick 3" },

  { action: "ban", team: "red", phase: "Ban 2" },
  { action: "ban", team: "blue", phase: "Ban 2" },

  { action: "pick", team: "red", phase: "Pick 4" },
  { action: "pick", team: "blue", phase: "Pick 4" },

  { action: "pick", team: "blue", phase: "Pick 5" },
  { action: "pick", team: "red", phase: "Pick 5" },

  { action: "pick", team: "red", phase: "Pick 6" },
  { action: "pick", team: "blue", phase: "Pick 6" },
];

const slotCounts = {
  blue: {
    picks: countSlots("blue", "pick"),
    bans: countSlots("blue", "ban"),
  },
  red: {
    picks: countSlots("red", "pick"),
    bans: countSlots("red", "ban"),
  },
};

const state = {
  draft: createInitialDraftState(),
  room: null,
  role: "local",
  localStarted: false,
  activeModal: null,
  joinRoomPreview: null,
  roomCode: "",
  roomCodeVisible: false,
  spectatorCode: "",
  spectatorCodeVisible: false,
  statusMessage: "Modo local. Crie ou entre em uma sala, ou clique em Iniciar para jogar sozinho.",
  isBusy: false,
};

const elements = {
  blueBans: document.querySelector("#blueBans"),
  bluePicks: document.querySelector("#bluePicks"),
  redBans: document.querySelector("#redBans"),
  redPicks: document.querySelector("#redPicks"),
  currentStepLabel: document.querySelector("#currentStepLabel"),
  blueActionBanner: document.querySelector("#blueActionBanner"),
  redActionBanner: document.querySelector("#redActionBanner"),
  blueTeamName: document.querySelector("#blueTeamName"),
  redTeamName: document.querySelector("#redTeamName"),
  turnTimer: document.querySelector("#turnTimer"),
  turnTimerValue: document.querySelector("#turnTimerValue"),
  poolCard: document.querySelector(".pool-card"),
  championPool: document.querySelector("#championPool"),
  resetDraftButton: document.querySelector("#resetDraftButton"),
  createRoomButton: document.querySelector("#createRoomButton"),
  openJoinRoomButton: document.querySelector("#openJoinRoomButton"),
  startDraftButton: document.querySelector("#startDraftButton"),
  leaveRoomButton: document.querySelector("#leaveRoomButton"),
  roomStatus: document.querySelector("#roomStatus"),
  roleBadge: document.querySelector("#roleBadge"),
  roomCodeValue: document.querySelector("#roomCodeValue"),
  spectatorCodeValue: document.querySelector("#spectatorCodeValue"),
  copyRoomCodeButton: document.querySelector("#copyRoomCodeButton"),
  toggleRoomCodeButton: document.querySelector("#toggleRoomCodeButton"),
  copySpectatorCodeButton: document.querySelector("#copySpectatorCodeButton"),
  toggleSpectatorCodeButton: document.querySelector("#toggleSpectatorCodeButton"),
  modalOverlay: document.querySelector("#modalOverlay"),
  createRoomModal: document.querySelector("#createRoomModal"),
  joinRoomModal: document.querySelector("#joinRoomModal"),
  createBlueNameInput: document.querySelector("#createBlueNameInput"),
  createRedNameInput: document.querySelector("#createRedNameInput"),
  closeCreateRoomModalButton: document.querySelector("#closeCreateRoomModalButton"),
  cancelCreateRoomButton: document.querySelector("#cancelCreateRoomButton"),
  confirmCreateRoomButton: document.querySelector("#confirmCreateRoomButton"),
  joinRoomCodeInput: document.querySelector("#joinRoomCodeInput"),
  joinSpectatorCodeInput: document.querySelector("#joinSpectatorCodeInput"),
  lookupRoomButton: document.querySelector("#lookupRoomButton"),
  joinRoomLookupStatus: document.querySelector("#joinRoomLookupStatus"),
  joinRoomOptions: document.querySelector("#joinRoomOptions"),
  joinBlueRoomButton: document.querySelector("#joinBlueRoomButton"),
  joinRedRoomButton: document.querySelector("#joinRedRoomButton"),
  joinSpectatorRoomButton: document.querySelector("#joinSpectatorRoomButton"),
  joinBlueRoomLabel: document.querySelector("#joinBlueRoomLabel"),
  joinRedRoomLabel: document.querySelector("#joinRedRoomLabel"),
  closeJoinRoomModalButton: document.querySelector("#closeJoinRoomModalButton"),
  cancelJoinRoomButton: document.querySelector("#cancelJoinRoomButton"),
};

let timerIntervalId = null;
let realtimeChannel = null;
let isAutoResolvingTurn = false;
let isSubmittingChoice = false;

elements.resetDraftButton.addEventListener("click", handleResetDraft);
elements.createRoomButton.addEventListener("click", openCreateRoomModal);
elements.openJoinRoomButton.addEventListener("click", openJoinRoomModal);
elements.startDraftButton.addEventListener("click", startDraft);
elements.leaveRoomButton.addEventListener("click", () => leaveRoom());
elements.copyRoomCodeButton.addEventListener("click", copyRoomCode);
elements.toggleRoomCodeButton.addEventListener("click", toggleRoomCodeVisibility);
elements.copySpectatorCodeButton.addEventListener("click", copySpectatorCode);
elements.toggleSpectatorCodeButton.addEventListener("click", toggleSpectatorCodeVisibility);
elements.closeCreateRoomModalButton.addEventListener("click", closeModal);
elements.cancelCreateRoomButton.addEventListener("click", closeModal);
elements.confirmCreateRoomButton.addEventListener("click", handleCreateRoomSubmit);
elements.closeJoinRoomModalButton.addEventListener("click", closeModal);
elements.cancelJoinRoomButton.addEventListener("click", closeModal);
elements.lookupRoomButton.addEventListener("click", lookupRoomForJoin);
elements.joinBlueRoomButton.addEventListener("click", () => joinRoomFromModal("blue"));
elements.joinRedRoomButton.addEventListener("click", () => joinRoomFromModal("red"));
elements.joinSpectatorRoomButton.addEventListener("click", () => joinRoomFromModal("spectator"));
elements.modalOverlay.addEventListener("click", handleOverlayClick);
window.addEventListener("keydown", handleWindowKeydown);

restoreSession();
render();
startTurnTimer();

function createInitialDraftState() {
  return {
    stepIndex: 0,
    blue: { bans: [], picks: [] },
    red: { bans: [], picks: [] },
    turnStartedAt: new Date().toISOString(),
  };
}

function render() {
  renderRoomPanel();
  renderTeamNames();
  renderCurrentStepLabel();
  renderCurrentActionBanner();
  renderTurnTimer();
  renderSlots();
  renderChampionPool();
  renderActiveStepState();
  renderModalState();
}

function renderRoomPanel() {
  const started = isDraftStarted();
  const busy = state.isBusy;
  const hasRoom = Boolean(state.room);

  elements.roomStatus.textContent = state.statusMessage;
  elements.roleBadge.textContent = formatRole(state.role);
  elements.roomCodeValue.textContent = getRoomCodeDisplayValue();
  elements.spectatorCodeValue.textContent = getSpectatorCodeDisplayValue();
  elements.leaveRoomButton.disabled = !state.room;
  elements.copyRoomCodeButton.disabled = !state.roomCode;
  elements.toggleRoomCodeButton.disabled = !state.roomCode;
  elements.copySpectatorCodeButton.disabled = !state.spectatorCode;
  elements.toggleSpectatorCodeButton.disabled = !state.spectatorCode;
  updateCodeToggleButton(
    elements.toggleRoomCodeButton,
    state.roomCodeVisible,
    "Mostrar codigo da sala",
    "Ocultar codigo da sala",
  );
  updateCodeToggleButton(
    elements.toggleSpectatorCodeButton,
    state.spectatorCodeVisible,
    "Mostrar codigo de espectador",
    "Ocultar codigo de espectador",
  );
  elements.resetDraftButton.disabled = state.role === "spectator";
  elements.startDraftButton.disabled = state.isBusy || (!canStartDraft() && !canStopDraft());
  elements.startDraftButton.textContent = started ? "Parar" : "Iniciar";
  elements.createRoomButton.disabled = busy || hasRoom;
  elements.openJoinRoomButton.disabled = busy || hasRoom;
  elements.confirmCreateRoomButton.disabled = busy;
  elements.lookupRoomButton.disabled = busy;
}

function renderTeamNames() {
  elements.blueTeamName.textContent = getTeamName("blue");
  elements.redTeamName.textContent = getTeamName("red");
}

function getRoomCodeDisplayValue() {
  if (!state.roomCode) {
    return "-";
  }

  return state.roomCodeVisible ? state.roomCode : "*".repeat(state.roomCode.length);
}

function getSpectatorCodeDisplayValue() {
  if (!state.spectatorCode) {
    return "-";
  }

  return state.spectatorCodeVisible ? state.spectatorCode : "*".repeat(state.spectatorCode.length);
}

async function copyRoomCode() {
  await copyTextToClipboard(state.roomCode, "Codigo da sala copiado.", "Nao foi possivel copiar o codigo da sala.");
}

async function copySpectatorCode() {
  await copyTextToClipboard(
    state.spectatorCode,
    "Codigo de espectador copiado.",
    "Nao foi possivel copiar o codigo de espectador.",
  );
}

async function copyTextToClipboard(value, successMessage, errorMessage) {
  if (!value) {
    return;
  }

  try {
    await navigator.clipboard.writeText(value);
    setStatus(successMessage);
  } catch (error) {
    setStatus(errorMessage);
  }

  render();
}

function renderModalState() {
  const hasModal = Boolean(state.activeModal);
  elements.modalOverlay.hidden = !hasModal;
  elements.modalOverlay.classList.toggle("is-hidden", !hasModal);
  elements.createRoomModal.hidden = state.activeModal !== "create";
  elements.joinRoomModal.hidden = state.activeModal !== "join";

  const preview = state.joinRoomPreview;
  const blueName = getTeamName("blue", preview);
  const redName = getTeamName("red", preview);
  const blueTaken = Boolean(preview?.blue_player_id && preview.blue_player_id !== localPlayerId);
  const redTaken = Boolean(preview?.red_player_id && preview.red_player_id !== localPlayerId);

  elements.joinBlueRoomLabel.textContent = blueName;
  elements.joinRedRoomLabel.textContent = redName;
  elements.joinRoomOptions.hidden = !preview;
  elements.joinBlueRoomButton.disabled = !preview || blueTaken || state.isBusy;
  elements.joinRedRoomButton.disabled = !preview || redTaken || state.isBusy;
  elements.joinSpectatorRoomButton.disabled = !preview || state.isBusy;
}

function openCreateRoomModal() {
  if (state.isBusy || state.room) {
    return;
  }

  elements.createBlueNameInput.value = getTeamName("blue");
  elements.createRedNameInput.value = getTeamName("red");
  state.activeModal = "create";
  renderModalState();
}

function openJoinRoomModal() {
  if (state.isBusy || state.room) {
    return;
  }

  resetJoinModal();
  state.activeModal = "join";
  renderModalState();
}

function closeModal() {
  state.activeModal = null;
  renderModalState();
}

function handleOverlayClick(event) {
  if (event.target === elements.modalOverlay) {
    closeModal();
  }
}

function handleWindowKeydown(event) {
  if (event.key === "Escape" && state.activeModal) {
    closeModal();
  }
}

async function handleCreateRoomSubmit() {
  const blueName = sanitizeTeamName(elements.createBlueNameInput.value, getDefaultTeamName("blue"));
  const redName = sanitizeTeamName(elements.createRedNameInput.value, getDefaultTeamName("red"));
  await createRoom(blueName, redName);
  if (state.room) {
    closeModal();
  }
}

function resetJoinModal() {
  state.joinRoomPreview = null;
  elements.joinRoomCodeInput.value = "";
  elements.joinSpectatorCodeInput.value = "";
  elements.joinRoomLookupStatus.textContent = "Informe o codigo da sala para carregar os times.";
}

async function lookupRoomForJoin() {
  const roomCode = elements.joinRoomCodeInput.value.trim().toUpperCase();
  if (!roomCode) {
    elements.joinRoomLookupStatus.textContent = "Informe o codigo da sala.";
    state.joinRoomPreview = null;
    renderModalState();
    return;
  }

  await withBusy(async () => {
    const { data, error } = await supabaseClient
      .from("draft_rooms")
      .select("*")
      .eq("code", roomCode)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      state.joinRoomPreview = null;
      elements.joinRoomLookupStatus.textContent = "Sala nao encontrada.";
      renderModalState();
      return;
    }

    state.joinRoomPreview = hydrateRoomRow(data);
    elements.joinRoomLookupStatus.textContent = `Sala encontrada. Escolha entre ${getTeamName("blue", state.joinRoomPreview)} e ${getTeamName("red", state.joinRoomPreview)}.`;
    renderModalState();
  });
}

async function joinRoomFromModal(role) {
  const preview = state.joinRoomPreview;
  if (!preview) {
    elements.joinRoomLookupStatus.textContent = "Busque uma sala antes de entrar.";
    renderModalState();
    return;
  }

  if (role === "spectator") {
    const spectatorCode = elements.joinSpectatorCodeInput.value.trim().toUpperCase();
    if (!spectatorCode) {
      elements.joinRoomLookupStatus.textContent = "Informe o codigo de espectador para entrar como espectador.";
      return;
    }

    if (spectatorCode !== (preview.spectator_code || "").toUpperCase()) {
      elements.joinRoomLookupStatus.textContent = "Codigo de espectador invalido.";
      return;
    }
  }

  await joinRoom(role, preview);
  if (state.room) {
    closeModal();
  }
}

function toggleRoomCodeVisibility() {
  if (!state.roomCode) {
    return;
  }

  state.roomCodeVisible = !state.roomCodeVisible;
  render();
}

function toggleSpectatorCodeVisibility() {
  if (!state.spectatorCode) {
    return;
  }

  state.spectatorCodeVisible = !state.spectatorCodeVisible;
  render();
}

function updateCodeToggleButton(button, isVisible, hiddenLabel, visibleLabel) {
  button.setAttribute("aria-pressed", String(isVisible));
  button.setAttribute("aria-label", isVisible ? visibleLabel : hiddenLabel);
  button.title = isVisible ? visibleLabel : hiddenLabel;
}

function renderCurrentStepLabel() {
  const currentStep = getCurrentStep();
  elements.currentStepLabel.textContent = currentStep ? (currentStep.action === "ban" ? "Ban" : "Pick") : "Finalizado";
}

function renderCurrentActionBanner() {
  const currentStep = getCurrentStep();
  const actionLabel = !currentStep ? "FINALIZADO" : currentStep.action === "ban" ? "BAN" : "PICK";
  const actionType = !currentStep ? "done" : currentStep.action;
  const stackedLabel = actionLabel
    .split("")
    .map((char) => `<span class="edge-action-banner-char">${char}</span>`)
    .join("");

  elements.blueActionBanner.innerHTML = stackedLabel;
  elements.redActionBanner.innerHTML = stackedLabel;
  elements.blueActionBanner.dataset.action = actionType;
  elements.redActionBanner.dataset.action = actionType;
}

function renderActiveStepState() {
  const currentStep = getCurrentStep();
  const isBanStep = currentStep?.action === "ban";
  const blueBansSection = elements.blueBans.closest(".slot-section");
  const bluePicksSection = elements.bluePicks.closest(".slot-section");
  const redBansSection = elements.redBans.closest(".slot-section");
  const redPicksSection = elements.redPicks.closest(".slot-section");
  const allSections = [blueBansSection, bluePicksSection, redBansSection, redPicksSection];

  allSections.forEach((section) => {
    section?.classList.remove("is-active-phase", "is-active-blue", "is-active-red");
  });

  const activeSection = currentStep
    ? currentStep.team === "blue"
      ? currentStep.action === "ban"
        ? blueBansSection
        : bluePicksSection
      : currentStep.action === "ban"
        ? redBansSection
        : redPicksSection
    : null;

  activeSection?.classList.add("is-active-phase");
  activeSection?.classList.add(currentStep?.team === "blue" ? "is-active-blue" : "is-active-red");
  elements.poolCard?.classList.toggle("is-ban-phase", isBanStep);
}

function renderSlots() {
  renderTeamSlots(elements.bluePicks, state.draft.blue.picks, slotCounts.blue.picks, "pick");
  renderTeamSlots(elements.blueBans, state.draft.blue.bans, slotCounts.blue.bans, "ban");
  renderTeamSlots(elements.redPicks, state.draft.red.picks, slotCounts.red.picks, "pick");
  renderTeamSlots(elements.redBans, state.draft.red.bans, slotCounts.red.bans, "ban");
}

function renderTeamSlots(container, values, size, type) {
  container.innerHTML = "";

  for (let index = 0; index < size; index += 1) {
    const item = document.createElement("li");
    item.className = `slot-item slot-item-${type} ${values[index] ? type : "empty"}`;

    if (values[index]) {
      if (isTimeoutEntry(values[index])) {
        item.classList.add("slot-item-timeout");
        item.innerHTML = `
          <span class="slot-card">
            <span>
              <strong>${type === "pick" ? "Pick perdido" : "Ban perdido"}</strong>
              <small>Tempo esgotado</small>
            </span>
          </span>
        `;
      } else {
        item.innerHTML = `
          <span class="slot-card">
            <img class="slot-avatar" src="${values[index].image || createFallbackAvatar(values[index].name)}" alt="${values[index].name}">
            <span>
              <strong>${values[index].name}</strong>
            </span>
          </span>
        `;
      }
    } else {
      item.textContent = type === "pick" ? String(index + 1) : "";
    }

    container.appendChild(item);
  }
}

function renderChampionPool() {
  elements.championPool.innerHTML = "";

  const currentStep = getCurrentStep();
  const bannedIds = getBannedIds();
  const pickedIds = getPickedIds();

  champions.forEach((champion) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "champion-button";

    if (currentStep) {
      button.classList.add(currentStep.team === "blue" ? "current-blue" : "current-red");
    }

    const isBanned = bannedIds.has(champion.id);
    const isPicked = pickedIds.has(champion.id);
    const unavailable = isBanned || isPicked || !currentStep || !canCurrentUserAct();
    button.disabled = unavailable;

    if (isPicked) {
      button.classList.add("is-picked");
    }

    if (isBanned) {
      button.classList.add("is-banned");
    }

    button.innerHTML = `
      <img class="champion-avatar" src="${champion.image || createFallbackAvatar(champion.name)}" alt="${champion.name}">
      <span class="champion-copy">
        <strong>${champion.name}</strong>
      </span>
    `;

    if (unavailable) {
      const reason = isPicked
        ? "Escolhido"
        : isBanned
          ? "Banido"
          : !currentStep
            ? "Finalizado"
            : getDisabledReason();
      const reasonMarkup = reason ? `<small>${reason}</small>` : "";

      button.innerHTML = `
        <img class="champion-avatar" src="${champion.image || createFallbackAvatar(champion.name)}" alt="${champion.name}">
        <span class="champion-copy">
          <strong>${champion.name}</strong>
          ${reasonMarkup}
        </span>
      `;
    } else {
      button.addEventListener("click", () => applyChoice(champion));
    }

    elements.championPool.appendChild(button);
  });
}

function renderTurnTimer() {
  const remainingSeconds = getRemainingTurnSeconds();
  const currentStep = getCurrentStep();

  elements.turnTimerValue.textContent = String(remainingSeconds);
  elements.turnTimer.classList.toggle("is-danger", remainingSeconds <= 10);

  if (currentStep && remainingSeconds === 0 && !isAutoResolvingTurn && !isSubmittingChoice && canCurrentUserAutoResolve()) {
    advanceTimedOutTurn();
    return;
  }

  if (!currentStep) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
}

function startTurnTimer() {
  clearInterval(timerIntervalId);
  timerIntervalId = window.setInterval(renderTurnTimer, 250);
}

function restartTurnTimer() {
  startTurnTimer();
  renderTurnTimer();
}

function getRemainingTurnSeconds() {
  const currentStep = getCurrentStep();
  if (!currentStep) {
    return 0;
  }

  if (!isDraftStarted()) {
    return TURN_DURATION_SECONDS;
  }

  const startedAt = new Date(state.draft.turnStartedAt || Date.now()).getTime();
  const elapsedMs = Date.now() - startedAt;
  return Math.max(0, TURN_DURATION_SECONDS - Math.floor(elapsedMs / 1000));
}

async function createRoom(blueName, redName) {
  await withBusy(async () => {
    const code = generateCode(6);
    const spectatorCode = generateCode(8);
    const payload = {
      code,
      blue_name: sanitizeTeamName(blueName, getDefaultTeamName("blue")),
      red_name: sanitizeTeamName(redName, getDefaultTeamName("red")),
      spectator_code: spectatorCode,
      status: "waiting",
      current_step: 0,
      blue_picks: [],
      red_picks: [],
      blue_bans: [],
      red_bans: [],
      turn_started_at: new Date().toISOString(),
      blue_player_id: localPlayerId,
    };

    let { data, error } = await supabaseClient
      .from("draft_rooms")
      .insert(payload)
      .select()
      .single();

    if (error && hasTeamNameColumnError(error)) {
      const fallbackPayload = { ...payload };
      delete fallbackPayload.blue_name;
      delete fallbackPayload.red_name;

      ({ data, error } = await supabaseClient
        .from("draft_rooms")
        .insert(fallbackPayload)
        .select()
        .single());
    }

    if (error) {
      throw error;
    }

    const hydratedRoom = hydrateRoomRow({
      ...data,
      blue_name: data.blue_name || payload.blue_name,
      red_name: data.red_name || payload.red_name,
    });
    saveRoomMeta(hydratedRoom.code, {
      blue_name: hydratedRoom.blue_name,
      red_name: hydratedRoom.red_name,
    });
    setStatus("Sala criada. Compartilhe os codigos e clique em Iniciar quando tudo estiver pronto.");
    await connectToRoom(hydratedRoom, "blue");
  });
}

async function joinRoom(role, roomPreview = null) {
  await withBusy(async () => {
    const roomCode = roomPreview?.code || elements.joinRoomCodeInput.value.trim().toUpperCase();
    if (!roomCode) {
      setStatus("Informe o codigo da sala.");
      if (state.activeModal === "join") {
        elements.joinRoomLookupStatus.textContent = "Informe o codigo da sala.";
      }
      return;
    }

    const { data, error } = await supabaseClient
      .from("draft_rooms")
      .select("*")
      .eq("code", roomCode)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      setStatus("Sala nao encontrada.");
      if (state.activeModal === "join") {
        elements.joinRoomLookupStatus.textContent = "Sala nao encontrada.";
      }
      return;
    }

    const hydratedRoom = hydrateRoomRow(data);

    if (role === "spectator") {
      setStatus("Conectado como espectador.");
      await connectToRoom(hydratedRoom, "spectator");
      return;
    }

    const playerColumn = role === "blue" ? "blue_player_id" : "red_player_id";
    const currentPlayer = hydratedRoom[playerColumn];
    if (currentPlayer && currentPlayer !== localPlayerId) {
      setStatus(`Esse lado ja esta ocupado.`);
      if (state.activeModal === "join") {
        elements.joinRoomLookupStatus.textContent = `O lado ${formatRole(role, hydratedRoom)} ja esta ocupado.`;
      }
      return;
    }

    const { data: claimedRoom, error: claimError } = await supabaseClient
      .from("draft_rooms")
      .update({ [playerColumn]: localPlayerId })
      .eq("id", hydratedRoom.id)
      .select()
      .single();

    if (claimError) {
      throw claimError;
    }

    const hydratedClaimedRoom = hydrateRoomRow(claimedRoom);
    setStatus(`Conectado como ${formatRole(role, hydratedClaimedRoom)}.`);
    await connectToRoom(hydratedClaimedRoom, role);
  });
}

async function connectToRoom(roomRow, role) {
  cleanupRealtime();

  state.room = hydrateRoomRow(roomRow);
  state.role = role;
  applyRoomRow(state.room);
  persistSession();
  subscribeToRoom(state.room.id);
  render();
}

function subscribeToRoom(roomId) {
  realtimeChannel = supabaseClient
    .channel(`draft-room-${roomId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "draft_rooms", filter: `id=eq.${roomId}` },
      (payload) => {
        if (payload.eventType === "DELETE") {
          setStatus("A sala foi encerrada.");
          leaveRoom(false);
          return;
        }

        const row = hydrateRoomRow(payload.new);
        state.room = row;
        applyRoomRow(row);
        render();
      },
    )
    .subscribe();
}

async function leaveRoom(shouldReleaseSlot = true) {
  const previousRoom = state.room;
  const previousRole = state.role;

  cleanupRealtime();
  clearPersistedSession();
  state.room = null;
  state.role = "local";
  state.localStarted = false;
  state.roomCode = "";
  state.roomCodeVisible = false;
  state.spectatorCode = "";
  state.spectatorCodeVisible = false;
  state.draft = createInitialDraftState();
  isAutoResolvingTurn = false;
  setStatus("Modo local. Crie ou entre em uma sala para jogar em dupla.");
  restartTurnTimer();
  render();

  if (!shouldReleaseSlot || !previousRoom || !["blue", "red"].includes(previousRole)) {
    return;
  }

  const playerColumn = previousRole === "blue" ? "blue_player_id" : "red_player_id";
  const payload = {
    [playerColumn]: null,
    status: "waiting",
  };

  await supabaseClient.from("draft_rooms").update(payload).eq("id", previousRoom.id);
}

async function handleResetDraft() {
  if (!state.room) {
    state.draft = createInitialDraftState();
    isAutoResolvingTurn = false;
    state.localStarted = false;
    state.statusMessage = "Modo local. Clique em Iniciar para comecar o draft.";
    restartTurnTimer();
    render();
    return;
  }

  if (state.role === "spectator") {
    setStatus("Espectador nao pode reiniciar a sala.");
    return;
  }

  await withBusy(async () => {
    const payload = {
      current_step: 0,
      blue_picks: [],
      red_picks: [],
      blue_bans: [],
      red_bans: [],
      turn_started_at: new Date().toISOString(),
      status: "waiting",
    };

    const { error } = await supabaseClient.from("draft_rooms").update(payload).eq("id", state.room.id);
    if (error) {
      throw error;
    }

    setStatus("Draft reiniciado.");
  });
}

async function startDraft() {
  if (isDraftStarted()) {
    await stopDraft();
    return;
  }

  if (!canStartDraft()) {
    setStatus("Voce nao pode iniciar agora.");
    return;
  }

  if (!state.room) {
    state.draft.turnStartedAt = new Date().toISOString();
    state.localStarted = true;
    state.statusMessage = "Draft local iniciado.";
    restartTurnTimer();
    render();
    return;
  }

  await withBusy(async () => {
    const payload = {
      status: "live",
      current_step: 0,
      turn_started_at: new Date().toISOString(),
    };

    const { error } = await supabaseClient.from("draft_rooms").update(payload).eq("id", state.room.id);
    if (error) {
      throw error;
    }

    setStatus("Draft iniciado.");
  });
}

async function stopDraft() {
  if (!canStopDraft()) {
    setStatus("Voce nao pode pausar agora.");
    return;
  }

  if (!state.room) {
    state.localStarted = false;
    state.statusMessage = "Draft local pausado.";
    restartTurnTimer();
    render();
    return;
  }

  await withBusy(async () => {
    const payload = {
      status: "waiting",
    };

    const { error } = await supabaseClient.from("draft_rooms").update(payload).eq("id", state.room.id);
    if (error) {
      throw error;
    }

    setStatus("Draft pausado.");
  });
}

async function applyChoice(champion) {
  const currentStep = getCurrentStep();
  if (!currentStep || isSubmittingChoice) {
    return;
  }

  isSubmittingChoice = true;

  try {
    if (state.room) {
      await submitRemoteChoice(champion, currentStep);
      return;
    }

    applyLocalChoice(champion, currentStep);
  } finally {
    isSubmittingChoice = false;
  }
}

function applyLocalChoice(champion, currentStep) {
  appendChoiceToDraftState(state.draft, currentStep, champion);
  state.draft.stepIndex += 1;
  state.draft.turnStartedAt = new Date().toISOString();
  isAutoResolvingTurn = false;
  restartTurnTimer();
  render();
}

async function submitRemoteChoice(champion, currentStep) {
  if (!canCurrentUserAct()) {
    setStatus("Nao e a sua vez.");
    return;
  }

  isAutoResolvingTurn = true;

  const payload = {
    current_step: state.draft.stepIndex + 1,
    turn_started_at: new Date().toISOString(),
    status: state.room.blue_player_id && state.room.red_player_id ? "live" : "waiting",
  };
  const nextDraftState = cloneDraftState(state.draft);
  appendChoiceToDraftState(nextDraftState, currentStep, champion);
  payload.blue_picks = nextDraftState.blue.picks;
  payload.red_picks = nextDraftState.red.picks;
  payload.blue_bans = nextDraftState.blue.bans;
  payload.red_bans = nextDraftState.red.bans;

  const { data, error } = await supabaseClient
    .from("draft_rooms")
    .update(payload)
    .eq("id", state.room.id)
    .eq("current_step", state.draft.stepIndex)
    .select()
    .single();

  isAutoResolvingTurn = false;

  if (error) {
    setStatus("Nao foi possivel enviar a jogada. A sala pode ter sido atualizada por outro jogador.");
    return;
  }

  if (data) {
    state.room = data;
    applyRoomRow(data);
    render();
  }
}

async function advanceTimedOutTurn() {
  const currentStep = getCurrentStep();
  if (!currentStep) {
    return;
  }
  const timedOutEntry = getTimedOutEntry(currentStep);
  const timeoutMessage = getTimeoutMessage(currentStep, timedOutEntry);

  isAutoResolvingTurn = true;

  try {
    if (!state.room) {
      appendChoiceToDraftState(state.draft, currentStep, timedOutEntry);
      state.draft.stepIndex += 1;
      state.draft.turnStartedAt = new Date().toISOString();
      setStatus(timeoutMessage);
      restartTurnTimer();
      render();
      return;
    }

    const payload = {
      current_step: state.draft.stepIndex + 1,
      turn_started_at: new Date().toISOString(),
      status: state.room.blue_player_id && state.room.red_player_id ? "live" : "waiting",
    };
    const nextDraftState = cloneDraftState(state.draft);
    appendChoiceToDraftState(nextDraftState, currentStep, timedOutEntry);
    payload.blue_picks = nextDraftState.blue.picks;
    payload.red_picks = nextDraftState.red.picks;
    payload.blue_bans = nextDraftState.blue.bans;
    payload.red_bans = nextDraftState.red.bans;

    const { data, error } = await supabaseClient
      .from("draft_rooms")
      .update(payload)
      .eq("id", state.room.id)
      .eq("current_step", state.draft.stepIndex)
      .select()
      .single();

    if (error) {
      return;
    }

    if (data) {
      setStatus(getTimeoutMessage(currentStep, timedOutEntry, state.room));
      state.room = hydrateRoomRow(data);
      applyRoomRow(state.room);
      render();
    }
  } finally {
    isAutoResolvingTurn = false;
  }
}

function canCurrentUserAct() {
  const currentStep = getCurrentStep();
  if (!currentStep) {
    return false;
  }

  if (!isDraftStarted()) {
    return false;
  }

  if (!state.room) {
    return true;
  }

  return state.role === currentStep.team;
}

function canCurrentUserAutoResolve() {
  const currentStep = getCurrentStep();
  if (!currentStep) {
    return false;
  }

  if (!isDraftStarted()) {
    return false;
  }

  if (!state.room) {
    return true;
  }

  return state.role !== "spectator";
}

function getDisabledReason() {
  const currentStep = getCurrentStep();
  if (!currentStep) {
    return "Finalizado";
  }

  if (!isDraftStarted()) {
    return "";
  }

  if (!state.room) {
    return "";
  }

  if (state.role === "spectator") {
    return "";
  }

  return "";
}

function getCurrentStep() {
  return draftOrder[state.draft.stepIndex];
}

function getAvailableChampions() {
  const bannedIds = getBannedIds();
  const pickedIds = getPickedIds();
  return champions.filter((champion) => !bannedIds.has(champion.id) && !pickedIds.has(champion.id));
}

function getBannedIds() {
  return new Set([
    ...state.draft.blue.bans.filter((entry) => !isSpecialDraftEntry(entry)).map((entry) => entry.id),
    ...state.draft.red.bans.filter((entry) => !isSpecialDraftEntry(entry)).map((entry) => entry.id),
  ]);
}

function getPickedIds() {
  return new Set([
    ...state.draft.blue.picks.filter((entry) => !isSpecialDraftEntry(entry)).map((entry) => entry.id),
    ...state.draft.red.picks.filter((entry) => !isSpecialDraftEntry(entry)).map((entry) => entry.id),
  ]);
}

function applyRoomRow(roomRow) {
  const hydratedRoom = hydrateRoomRow(roomRow);
  state.room = hydratedRoom;
  state.roomCode = hydratedRoom.code || "";
  state.roomCodeVisible = false;
  state.spectatorCode = hydratedRoom.spectator_code || "";
  state.spectatorCodeVisible = false;
  saveRoomMeta(hydratedRoom.code, {
    blue_name: hydratedRoom.blue_name,
    red_name: hydratedRoom.red_name,
  });
  isSubmittingChoice = false;
  isAutoResolvingTurn = false;
  state.draft = {
    stepIndex: hydratedRoom.current_step ?? 0,
    blue: {
      picks: normalizeEntries(hydratedRoom.blue_picks),
      bans: normalizeEntries(hydratedRoom.blue_bans),
    },
    red: {
      picks: normalizeEntries(hydratedRoom.red_picks),
      bans: normalizeEntries(hydratedRoom.red_bans),
    },
    turnStartedAt: hydratedRoom.turn_started_at || new Date().toISOString(),
  };
  restartTurnTimer();
}

function isDraftStarted() {
  if (!state.room) {
    return state.localStarted;
  }

  return state.room.status === "live";
}

function canStartDraft() {
  if (!state.room) {
    return !isDraftStarted();
  }

  if (state.role !== "blue") {
    return false;
  }

  if (state.room.status === "live") {
    return false;
  }

  return Boolean(state.room.blue_player_id && state.room.red_player_id);
}

function canStopDraft() {
  if (!isDraftStarted()) {
    return false;
  }

  if (!state.room) {
    return true;
  }

  return state.role === "blue";
}

function normalizeEntries(entries) {
  return Array.isArray(entries)
    ? entries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      kind: entry.kind || null,
      image: entry.image || (entry.kind ? "" : `assets/characters/${entry.id}.png`),
    }))
    : [];
}

function appendChoiceToDraftState(draftState, currentStep, entry) {
  const teamState = draftState[currentStep.team];
  if (currentStep.action === "ban") {
    teamState.bans.push(entry);
  } else {
    teamState.picks.push(entry);
  }
}

function cloneDraftState(draftState) {
  return {
    stepIndex: draftState.stepIndex,
    turnStartedAt: draftState.turnStartedAt,
    blue: {
      picks: [...draftState.blue.picks],
      bans: [...draftState.blue.bans],
    },
    red: {
      picks: [...draftState.red.picks],
      bans: [...draftState.red.bans],
    },
  };
}

function createTimeoutEntry(currentStep) {
  return {
    id: `timeout-${currentStep.team}-${currentStep.action}-${state.draft.stepIndex}`,
    name: "Tempo esgotado",
    kind: "timeout",
    image: "",
  };
}

function getTimedOutEntry(currentStep) {
  if (currentStep.action === "pick") {
    const availableChampions = getAvailableChampions();
    if (availableChampions.length) {
      const randomIndex = Math.floor(Math.random() * availableChampions.length);
      return availableChampions[randomIndex];
    }
  }

  return createTimeoutEntry(currentStep);
}

function getTimeoutMessage(currentStep, entry, roomRow = state.room) {
  const teamName = formatRole(currentStep.team, roomRow);
  if (currentStep.action === "pick" && !isTimeoutEntry(entry)) {
    return `Tempo de ${teamName} esgotado. Pick automatico: ${entry.name}.`;
  }

  if (currentStep.action === "pick") {
    return `Tempo de ${teamName} esgotado. Pick perdido.`;
  }

  return `Tempo de ${teamName} esgotado. Ban perdido.`;
}

function isTimeoutEntry(entry) {
  return entry?.kind === "timeout";
}

function isSpecialDraftEntry(entry) {
  return Boolean(entry?.kind);
}

function setStatus(message) {
  state.statusMessage = message;
  renderRoomPanel();
}

function cleanupRealtime() {
  if (!realtimeChannel) {
    return;
  }

  supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel = null;
}

async function withBusy(task) {
  if (state.isBusy) {
    return;
  }

  state.isBusy = true;
  render();

  try {
    await task();
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Algo deu errado ao falar com o Supabase.");
  } finally {
    state.isBusy = false;
    render();
  }
}

function generateCode(length) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

function getOrCreateLocalPlayerId() {
  const saved = window.sessionStorage.getItem(PLAYER_ID_STORAGE_KEY);
  if (saved) {
    return saved;
  }

  const created = crypto.randomUUID();
  window.sessionStorage.setItem(PLAYER_ID_STORAGE_KEY, created);
  return created;
}

function persistSession() {
  if (!state.room) {
    return;
  }

  const payload = {
    roomId: state.room.id,
    role: state.role,
  };

  window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
}

function clearPersistedSession() {
  window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

async function restoreSession() {
  const saved = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) {
    return;
  }

  try {
    const session = JSON.parse(saved);
    if (!session?.roomId) {
      return;
    }

    const { data, error } = await supabaseClient
      .from("draft_rooms")
      .select("*")
      .eq("id", session.roomId)
      .maybeSingle();

    if (error || !data) {
      clearPersistedSession();
      return;
    }

    await connectToRoom(hydrateRoomRow(data), session.role || "spectator");
    setStatus(`Reconectado como ${formatRole(state.role)}.`);
  } catch (error) {
    console.error(error);
    clearPersistedSession();
  }
}

function formatRole(role, roomRow = state.room) {
  if (role === "blue") {
    return getTeamName("blue", roomRow);
  }

  if (role === "red") {
    return getTeamName("red", roomRow);
  }

  if (role === "spectator") {
    return "Espectador";
  }

  return "Local";
}

function getDefaultTeamName(team) {
  return team === "blue" ? "Arquimae" : "Rei Oculto";
}

function sanitizeTeamName(value, fallback) {
  return (value || "").trim() || fallback;
}

function getTeamName(team, roomRow = state.room) {
  const key = team === "blue" ? "blue_name" : "red_name";
  return sanitizeTeamName(roomRow?.[key], getDefaultTeamName(team));
}

function hasTeamNameColumnError(error) {
  const message = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`.toLowerCase();
  return message.includes("blue_name") || message.includes("red_name");
}

function hydrateRoomRow(roomRow) {
  if (!roomRow) {
    return roomRow;
  }

  const savedMeta = getSavedRoomMeta(roomRow.code);
  return {
    ...roomRow,
    blue_name: sanitizeTeamName(roomRow.blue_name || savedMeta.blue_name, getDefaultTeamName("blue")),
    red_name: sanitizeTeamName(roomRow.red_name || savedMeta.red_name, getDefaultTeamName("red")),
  };
}

function saveRoomMeta(code, meta) {
  if (!code) {
    return;
  }

  const saved = getAllSavedRoomMeta();
  saved[code] = {
    blue_name: sanitizeTeamName(meta.blue_name, getDefaultTeamName("blue")),
    red_name: sanitizeTeamName(meta.red_name, getDefaultTeamName("red")),
  };
  window.localStorage.setItem(ROOM_META_STORAGE_KEY, JSON.stringify(saved));
}

function getSavedRoomMeta(code) {
  if (!code) {
    return {};
  }

  const saved = getAllSavedRoomMeta();
  return saved[code] || {};
}

function getAllSavedRoomMeta() {
  try {
    return JSON.parse(window.localStorage.getItem(ROOM_META_STORAGE_KEY) || "{}");
  } catch (error) {
    console.error(error);
    return {};
  }
}

function countSlots(team, action) {
  return draftOrder.filter((step) => step.team === team && step.action === action).length;
}

function formatChampionName(slug) {
  const customNames = {
    mcginnis: "McGinnis",
    "grey-talon": "Grey Talon",
    "lady-geist": "Lady Geist",
    "mo-and-krill": "Mo & Krill",
    "the-doorman": "The Doorman",
  };

  if (customNames[slug]) {
    return customNames[slug];
  }

  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function createFallbackAvatar(name) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f4f4f5" />
          <stop offset="100%" stop-color="#27272a" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="24" fill="url(#bg)" />
      <text x="50%" y="54%" fill="#111827" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700" text-anchor="middle">${initials}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
