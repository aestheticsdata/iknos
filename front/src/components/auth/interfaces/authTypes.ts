/** The four screens the auth shell draws (IKN-137). */
export const AUTH_PAGE = { login: "login", register: "register", recover: "recover", about: "about" } as const;

export type AuthPage = (typeof AUTH_PAGE)[keyof typeof AUTH_PAGE];

export type AuthChassisProps = {
  page: AuthPage;
  children: React.ReactNode;
};
