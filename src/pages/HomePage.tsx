import { Navigate } from "react-router-dom";
import { wasSignedOut } from "@/auth/signed-out-flag";
import { sessionStore } from "@/auth/storage";
import { NotFoundPage } from "./NotFoundPage";

/**
 * O Maaxis devolve quem acabou de sair para a raiz do site (único endereço de retorno cadastrado para o logout).
 * Quem saiu volta à tela de entrada ("Você saiu"); qualquer outra visita à raiz continua sendo a página 404.
 */
export function HomePage() {
  return wasSignedOut(sessionStore()) ? <Navigate to="/entrar" replace /> : <NotFoundPage />;
}
