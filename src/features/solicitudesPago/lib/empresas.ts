// Empresas que llevan solicitudes de pago. Cada una tiene su numeración, sus firmantes y su logo.
export const EMPRESAS = ["MARTE", "EMUSA"] as const;
export type Empresa = (typeof EMPRESAS)[number];

export const RAZON_SOCIAL: Record<Empresa, string> = {
  MARTE: "Empresa Minera MARTE S.R.L.",
  EMUSA: "EMPRESA MINERA UNIFICADA S.A."
};

export const empresaDe = (valor: string | null | undefined): Empresa => (valor === "EMUSA" ? "EMUSA" : "MARTE");
