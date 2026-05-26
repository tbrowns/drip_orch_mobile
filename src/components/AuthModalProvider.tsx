import { createContext, ReactNode, useContext, useState } from "react";

type AuthModalType = "login" | "signup" | null;

type AuthModalContextType = {
  modalType: AuthModalType;
  openLoginModal: () => void;
  openSignupModal: () => void;
  closeModal: () => void;
};

const AuthModalContext = createContext<AuthModalContextType | undefined>(
  undefined,
);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [modalType, setModalType] = useState<AuthModalType>(null);

  return (
    <AuthModalContext.Provider
      value={{
        modalType,
        openLoginModal: () => setModalType("login"),
        openSignupModal: () => setModalType("signup"),
        closeModal: () => setModalType(null),
      }}
    >
      {children}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error("useAuthModal must be used within AuthModalProvider");
  }
  return context;
}
