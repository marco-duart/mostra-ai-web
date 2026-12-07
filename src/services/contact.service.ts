import { api } from "@/lib/api";

/** Formulário "Fale conosco" do site (sem login). */
export const contactService = {
  async sendContact(dto: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<void> {
    await api.post("/api/v1/public/contact", dto);
  },
};
