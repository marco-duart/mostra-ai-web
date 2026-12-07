import { createAuthStore } from "./store";
import { localStore } from "./storage";

/** O estado único da sessão deste navegador (a tela e o cliente HTTP leem do mesmo lugar). */
export const authStore = createAuthStore(localStore());
