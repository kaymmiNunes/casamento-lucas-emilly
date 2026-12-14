// Tipos globais usados apenas pela verificação estática (npm run typecheck).
interface Window {
  __appReady?: boolean;
  webkitAudioContext?: typeof AudioContext;
}
