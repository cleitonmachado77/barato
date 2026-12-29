const FORMAT = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function checkedAtLabel(at: number) {
  return FORMAT.format(at).replace(", ", " às ");
}
