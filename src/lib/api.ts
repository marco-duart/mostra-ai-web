import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { authStore } from "@/auth/instance";
import { maaxisAuth } from "@/auth/maaxis";
import { recoverFromUnauthorized } from "@/auth/recover";
import { requestPolicy } from "@/auth/request-policy";
import { apiErrorCode, apiErrorStatus, orgProblemFromError } from "@/lib/errors";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true", // Apenas para ambiente dev com ngrok
  },
  timeout: 15000,
});

// Vitrine e mesa são públicas: só as rotas que pedem login levam `Authorization` e, as da empresa, `X-Org-Id`.
api.interceptors.request.use(async (config) => {
  const policy = requestPolicy(config.url);
  if (policy.auth && !config.headers.get("Authorization")) {
    const token = await maaxisAuth.accessToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  if (policy.org && !config.headers.get("X-Org-Id")) {
    const orgId = authStore.get().currentOrgId;
    if (orgId) config.headers.set("X-Org-Id", orgId);
  }
  return config;
});

/** Sessão sem volta: esquece o login deste navegador e leva a pessoa para a entrada Maaxis. */
function sessionLost() {
  authStore.setStatus("signedOut");
  void maaxisAuth
    .clearLocalSession()
    .then(() => maaxisAuth.login())
    .catch(() => undefined);
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const policy = requestPolicy(original?.url);

    // 401: renova o acesso uma vez e repete a chamada; se não houver como, volta para o login.
    if (apiErrorStatus(error) === 401 && policy.auth && original && !original._retry) {
      original._retry = true;
      const token = await recoverFromUnauthorized(apiErrorCode(error), {
        renew: () => maaxisAuth.renewAccessToken(),
        onSessionLost: sessionLost,
        onAccountDisabled: () => authStore.setStatus("disabled"),
      });
      if (token) {
        original.headers.set("Authorization", `Bearer ${token}`);
        return api(original);
      }
    }

    // Empresa suspensa, MostraAi desativado, sem vínculo ou sem escolha: o painel troca de tela.
    if (policy.org) {
      const problem = orgProblemFromError(error);
      if (problem) authStore.setOrgProblem(problem);
    }

    return Promise.reject(error);
  },
);
