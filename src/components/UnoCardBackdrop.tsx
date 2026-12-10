import { UnoCard } from "@/games/uno/UnoCard";

/** Decorative Uno-style backdrop for picker tiles, lobby, and play table. */
export function UnoCardBackdrop({
  page = false,
  play = false,
}: {
  page?: boolean;
  /** Rich felt-table scene for the live game board. */
  play?: boolean;
}) {
  const fanCards = [
    { rot: -18, card: "R7" },
    { rot: -8, card: "B+2" },
    { rot: 2, card: "GS" },
    { rot: 10, card: "Y3" },
    { rot: 18, card: "W+4" },
    { rot: 26, card: "B9" },
  ] as const;

  const mode = play ? "play" : page ? "page" : "tile";

  return (
    <div
      className={`uno-card-backdrop uno-card-backdrop--${mode}`}
      aria-hidden
    >
      {play ? (
        <>
          <div className="uno-play-bg__base" />
          <div className="uno-play-bg__grain" />
          <div className="uno-play-bg__spots" />
          <div className="uno-play-bg__table">
            <div className="uno-play-bg__rail" />
            <div className="uno-play-bg__felt" />
            <div className="uno-play-bg__shine" />
          </div>
          <div className="uno-play-bg__vignette" />
        </>
      ) : (
        <>
          <div className="uno-card-backdrop__glow" />
          <div className="uno-card-backdrop__fan">
            {fanCards.map((c, i) => (
              <div
                key={`${c.card}-${i}`}
                className="uno-card-backdrop__card-wrap"
                style={{
                  left: `${8 + i * 14}%`,
                  ["--rot" as string]: `${c.rot}deg`,
                }}
              >
                <UnoCard card={c.card} size="sm" />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
