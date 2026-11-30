export type ClientType = "microempresa" | "startup" | "grandeEmpresa";

export const RISK_SEVERITIES = ["baixa", "média", "alta"] as const;
export type RiskSeverity = (typeof RISK_SEVERITIES)[number];

export interface ContractRisk {
  readonly clause: string;
  readonly risk: string;
  readonly severity: RiskSeverity;
  readonly explanation: string;
}

export interface ContractAnalysis {
  readonly risks: readonly ContractRisk[];
}

const CLIENT_GUIDELINES: Record<ClientType, string> = {
  microempresa:
    "O cliente é uma microempresa: faça uma análise simples e direta, destacando apenas os pontos mais importantes.",
  startup:
    "O cliente é uma startup: faça uma análise objetiva, destacando os pontos mais relevantes e os possíveis riscos.",
  grandeEmpresa:
    "O cliente é uma grande empresa: faça uma análise detalhada, abordando todos os aspectos e as possíveis implicações legais.",
};

/** Exemplo do formato de saída, serializado no prompt; assim o JSON é sempre válido. */
const OUTPUT_EXAMPLE: ContractAnalysis = {
  risks: [
    {
      clause: "Cláusula X.Y",
      risk: "Resumo do risco em uma frase",
      severity: "média",
      explanation: "Por que isso é um risco e o que o cliente deveria negociar",
    },
  ],
};

export interface ContractAnalysisInput {
  readonly contractText: string;
  readonly clientType: ClientType;
}

/**
 * Monta o prompt em seções explícitas: tarefa → contexto do cliente →
 * dados (delimitados) → formato de saída.
 */
export function buildContractAnalysisPrompt({
  contractText,
  clientType,
}: ContractAnalysisInput): string {
  return [
    "Você receberá um contrato de prestação de serviços de desenvolvimento de software.",
    "Identifique as cláusulas que representam risco para o CONTRATANTE.",
    CLIENT_GUIDELINES[clientType],
    "",
    "<contrato>",
    contractText.trim(),
    "</contrato>",
    "",
    "Responda exclusivamente com um JSON válido, sem texto adicional, seguindo esta estrutura:",
    JSON.stringify(OUTPUT_EXAMPLE, null, 2),
    `O campo "severity" deve ser um destes valores: ${RISK_SEVERITIES.join(", ")}.`,
  ].join("\n");
}

/** Faz o parse e valida a resposta do modelo; nunca confie cegamente na saída de um LLM. */
export function parseContractAnalysis(raw: string): ContractAnalysis {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`A resposta do modelo não é um JSON válido:\n${raw}`);
  }

  if (!isRecord(data) || !Array.isArray(data.risks)) {
    throw new Error(`JSON fora do formato esperado (falta o array "risks"):\n${raw}`);
  }

  const risks = data.risks.map((item, index): ContractRisk => {
    if (!isContractRisk(item)) {
      throw new Error(
        `Item ${index} de "risks" está fora do formato esperado: ${JSON.stringify(item)}`,
      );
    }
    return item;
  });

  return { risks };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isContractRisk(value: unknown): value is ContractRisk {
  return (
    isRecord(value) &&
    typeof value.clause === "string" &&
    typeof value.risk === "string" &&
    typeof value.explanation === "string" &&
    RISK_SEVERITIES.includes(value.severity as RiskSeverity)
  );
}
