import { Modal } from "../../../primitives/Modal";
import { DetachWindowIcon } from "../../../icons";
import { DetachedWindow } from "./DetachedWindow";
import type { MarketStateSettings } from "../marketStateSettings";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { uiText } from "../uiText";
import "./MarketStateHelpModal.css";

export interface MarketStateHelpModalProps {
  open: boolean;
  onClose: () => void;
  /** Read only to print the reader's own neutral band in the drawings, rather than the default —
   *  an explanation describing settings someone has already changed is worse than none. */
  settings: MarketStateSettings;
  /** The window this has been torn off into, or null. */
  detachedWindow: Window | null;
  onDetach: () => void;
  onDetachedClose: () => void;
  themeSource: HTMLElement | null;
}

/** One step of the pipeline, drawn. The whole panel is this same thing repeated, and seeing it once
 *  makes every number in it readable. */
function PipelineDiagram() {
  return (
    <svg className="lq-ms-help__figure" viewBox="0 0 460 96" role="img" aria-label={uiText("Un indicateur devient un score sur 100, puis un camp", "An indicator becomes a score out of 100, then a side", "Un indicador se convierte en una puntuación sobre 100, luego en un lado")}>
      <rect x="2" y="24" width="110" height="40" className="lq-ms-help__box" />
      <text x="57" y="42" textAnchor="middle" className="lq-ms-help__box-title">
        RSI(14)
      </text>
      <text x="57" y="56" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText("vaut 63,4", "is 63.4", "vale 63,4")}
      </text>

      <path d="M118 44 H160" className="lq-ms-help__arrow" markerEnd="url(#lq-ms-help-arrow)" />
      <text x="139" y="36" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText("traduit", "translated", "traducido")}
      </text>

      <rect x="166" y="24" width="110" height="40" className="lq-ms-help__box" />
      <text x="221" y="42" textAnchor="middle" className="lq-ms-help__box-title">
        68 / 100
      </text>
      <text x="221" y="56" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText("son score", "its score", "su puntuación")}
      </text>

      <path d="M282 44 H324" className="lq-ms-help__arrow" markerEnd="url(#lq-ms-help-arrow)" />
      <text x="303" y="36" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText("seuils", "thresholds", "umbrales")}
      </text>

      <rect x="330" y="24" width="126" height="40" className="lq-ms-help__box lq-ms-help__box--up" />
      <text x="393" y="42" textAnchor="middle" className="lq-ms-help__box-title">
        {uiText("vote LONG", "votes LONG", "vota LONG")}
      </text>
      <text x="393" y="56" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText("68 ≥ seuil 60", "68 ≥ threshold 60", "68 ≥ umbral 60")}
      </text>

      <defs>
        <marker id="lq-ms-help-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="var(--lq-color-text-muted)" />
        </marker>
      </defs>
    </svg>
  );
}

/** The scale the signal is read on: 0 to 100, the neutral band in the middle. */
function SignalScale({ band }: { band: number }) {
  const low = 50 - band;
  const high = 50 + band;
  return (
    <svg className="lq-ms-help__figure" viewBox="0 0 460 60" role="img" aria-label={uiText(`Échelle du signal, bande neutre de ${low} à ${high}`, `Signal scale, neutral band from ${low} to ${high}`, `Escala de la señal, banda neutral de ${low} a ${high}`)}>
      <rect x="0" y="14" width="460" height="18" fill="var(--lq-color-down)" opacity="0.2" />
      <rect x={(low / 100) * 460} y="14" width={((high - low) / 100) * 460} height="18" fill="var(--lq-color-text-muted)" opacity="0.2" />
      <rect x={(high / 100) * 460} y="14" width={460 - (high / 100) * 460} height="18" fill="var(--lq-color-up)" opacity="0.2" />
      <line x1="230" y1="8" x2="230" y2="38" stroke="var(--lq-color-text)" strokeWidth="1" />
      <text x="4" y="52" className="lq-ms-help__box-sub">
        {uiText("0 · short franc", "0 · clear short", "0 · short claro")}
      </text>
      <text x="230" y="52" textAnchor="middle" className="lq-ms-help__box-sub">
        {uiText(`${low} à ${high} · aucun camp`, `${low} to ${high} · no side`, `${low} a ${high} · ningún lado`)}
      </text>
      <text x="456" y="52" textAnchor="end" className="lq-ms-help__box-sub">
        {uiText("100 · long franc", "100 · clear long", "100 · long claro")}
      </text>
      <text x="230" y="10" textAnchor="middle" className="lq-ms-help__box-sub">
        50
      </text>
    </svg>
  );
}

/** The same eight sources, read two ways — which is the one thing worth understanding here. */
function DisagreementDiagram() {
  return (
    <svg
      className="lq-ms-help__figure"
      viewBox="0 0 460 132"
      role="img"
      aria-label={uiText("Deux marchés différents : huit sources faibles, contre une forte contre trois faibles", "Two different markets: eight weak sources, versus one strong against three weak", "Dos mercados distintos: ocho fuentes débiles, frente a una fuerte contra tres débiles")}
    >
      <text x="0" y="12" className="lq-ms-help__box-title">
        {uiText("A · huit sources, toutes un peu longues", "A · eight sources, all slightly long", "A · ocho fuentes, todas un poco long")}
      </text>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={i * 58} y="18" width="50" height="14" fill="var(--lq-color-up)" opacity="0.35" />
      ))}
      <text x="0" y="46" className="lq-ms-help__box-sub">
        {uiText("vote LONG 100 % · signal 57 — tout le monde est d'accord, personne n'est convaincu", "vote LONG 100% · signal 57 — everyone agrees, no one is convinced", "voto LONG 100 % · señal 57 — todos están de acuerdo, nadie está convencido")}
      </text>

      <text x="0" y="80" className="lq-ms-help__box-title">
        {uiText("B · une source très longue, trois un peu shorts", "B · one very long source, three slightly short", "B · una fuente muy long, tres un poco short")}
      </text>
      <rect x="0" y="86" width="50" height="14" fill="var(--lq-color-up)" opacity="0.85" />
      {[1, 2, 3].map((i) => (
        <rect key={i} x={i * 58} y="86" width="50" height="14" fill="var(--lq-color-down)" opacity="0.3" />
      ))}
      <text x="0" y="114" className="lq-ms-help__box-sub">
        {uiText("vote SHORT 75 % · signal 56 — la majorité penche short, la force est du côté long", "vote SHORT 75% · signal 56 — the majority leans short, the strength is on the long side", "voto SHORT 75 % · señal 56 — la mayoría se inclina short, la fuerza está del lado long")}
      </text>
    </svg>
  );
}

const axesFr = (): { label: string; what: string; reads: string }[] => [
  { label: "TREND", what: "Le sens du marché.", reads: "50 = aucune direction. Au-dessus, il monte. En dessous, il descend." },
  { label: "MOM", what: "La vitesse du mouvement en cours.", reads: "50 = à l'équilibre. Indépendant du sens de fond." },
  { label: "VOL", what: "L'amplitude des mouvements.", reads: "Rapportée à l'habitude de cet instrument. 100 = agité comme jamais." },
  { label: "FLOW", what: "Le volume derrière le mouvement.", reads: "50 = volume ordinaire. Haut = du vrai monde échange." },
  { label: "RISK", what: "Ce qui joue contre une position.", reads: "Bas vaut mieux que haut. Seul axe compté à l'envers." },
];

/** What every part of the Market State readout means.
 *
 *  Written because the two figures the panel leads with answer different questions and look like
 *  they answer the same one. Short paragraphs and drawings rather than prose: this is read once, in
 *  a hurry, by someone who has just noticed two numbers disagreeing — not studied. */
function HelpBodyFr({ settings }: { settings: MarketStateSettings }) {
  const band = settings.neutralBand;
  return (
    <div className="lq-ms-help">
      <p className="lq-ms-help__lead">
        Ce panneau lit les indicateurs qui sont <strong>déjà sur le graphique</strong> et les résume. Il n&apos;ajoute
        aucune donnée.
      </p>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">1 · Comment une source devient un vote</h4>
        <p>
          Chaque indicateur est traduit en un <strong>score sur 100</strong>. Puis deux seuils décident de son camp.
        </p>
        <PipelineDiagram />
        <p>
          Au-dessus du seuil haut, la source vote <strong>long</strong>. En dessous du seuil bas, elle vote{" "}
          <strong>short</strong>. Entre les deux, elle est <strong>neutre</strong>.
        </p>
        <p className="lq-ms-help__note">Les deux seuils se règlent source par source, dans la roue crantée.</p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">2 · Les trois cases du haut : qui vote quoi</h4>
        <p>
          Elles comptent les voix. Chaque case est la <strong>part du poids total</strong> qui lit le marché dans ce
          sens-là.
        </p>
        <p>
          Les trois font toujours 100 %. Une source dont l&apos;axe ne compte pas dans le signal ne vote pas ici non
          plus.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">3 · La case du bas : la force</h4>
        <p>
          Le signal est une <strong>moyenne pondérée des cinq axes</strong>, lue du côté long.
        </p>
        <SignalScale band={band} />
        <p>
          Entre <strong>{50 - band}</strong> et <strong>{50 + band}</strong>, il est neutre : les axes se contredisent
          trop pour dire quoi que ce soit.
        </p>
        <p>
          Le pourcentage est retourné du côté où il tombe. Un signal à 26 s&apos;affiche <strong>SHORT 74 %</strong>,
          parce que c&apos;est ainsi qu&apos;il se lit.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">4 · Pourquoi les deux peuvent se contredire</h4>
        <p>
          Parce qu&apos;ils ne répondent pas à la même question. Le vote dit <strong>combien</strong> de sources
          penchent d&apos;un côté. La moyenne dit <strong>avec quelle force</strong>.
        </p>
        <DisagreementDiagram />
        <p>
          Quand les deux divergent, c&apos;est une information sur le marché : un accord sans conviction, ou une
          conviction isolée. <strong>Ce n&apos;est pas une incohérence du panneau.</strong>
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">5 · Confirmer sur N séances</h4>
        <p>
          Un marché qui traverse la bande neutre alterne vraiment short, neutre, short. C&apos;est le marché, pas un
          défaut. Mais une lecture qui scintille est une lecture sur laquelle on ne peut rien décider.
        </p>
        <p>
          La case <strong>« Confirmer sur N séances »</strong>, sous la ligne du signal, retient le verdict : un camp
          n&apos;est nommé qu&apos;une fois qu&apos;il a été lu pareil <strong>N bougies de suite</strong>.
        </p>
        <p>
          Tant qu&apos;il ne l&apos;a pas été, la ligne affiche <strong>NEUTRE</strong> — le nom honnête de « rien
          n&apos;a tenu assez longtemps pour valoir la peine d&apos;être annoncé ». Un compteur à droite indique où en
          est le camp en attente.
        </p>
        <p className="lq-ms-help__note">
          Les zones colorées suivent la même règle, puisqu&apos;elles lisent la même fonction. À 3 séances, un historique
          typique passe d&apos;environ 214 basculements à 103 ; à 8, à une cinquantaine.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">6 · Les cinq axes</h4>
        <dl className="lq-ms-help__axes">
          {axesFr().map((axis) => (
            <div key={axis.label} className="lq-ms-help__axis">
              <dt>{axis.label}</dt>
              <dd>
                <strong>{axis.what}</strong>
                <span className="lq-ms-help__note"> {axis.reads}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="lq-ms-help__note">
          Cliquer une ligne ouvre ce qui l&apos;a nourrie : quel indicateur, ce qu&apos;il vaut, ce que ça donne sur 100,
          son poids, et le calcul avec les nombres de cette bougie déjà remplacés.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">7 · Les zones colorées</h4>
        <p>
          La case « Surligner les zones » teinte le graphique : <strong>vert</strong> pour long, <strong>gris</strong>{" "}
          pour neutre, <strong>rouge</strong> pour short.
        </p>
        <p>
          C&apos;est la même fonction que celle qui remplit ce panneau, calculée <strong>barre par barre</strong>. La
          couleur sous une bougie dit donc exactement ce que dirait le panneau en la survolant.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">8 · Une seule bougie à la fois</h4>
        <p>
          Tout ce qui est affiché décrit <strong>une</strong> bougie : la dernière visible, ou celle que survole le
          pointeur.
        </p>
        <p className="lq-ms-help__note">Sa date est rappelée en bas du panneau.</p>
      </section>
    </div>
  );
}

const AXES_EN: { label: string; what: string; reads: string }[] = [
  { label: "TREND", what: "Which way the market is going.", reads: "50 = no direction. Above, it is rising. Below, it is falling." },
  { label: "MOM", what: "The speed of the current move.", reads: "50 = balanced. Independent of the underlying direction." },
  { label: "VOL", what: "The size of the moves.", reads: "Relative to what is usual for this instrument. 100 = as choppy as ever." },
  { label: "FLOW", what: "The volume behind the move.", reads: "50 = ordinary volume. High = real trading is happening." },
  { label: "RISK", what: "What works against a position.", reads: "Low is better than high. The only axis counted in reverse." },
];

/** `HelpBodyFr` in English (also shown for Spanish). Same sections, same drawings. */
function HelpBodyEn({ settings }: { settings: MarketStateSettings }) {
  const band = settings.neutralBand;
  return (
    <div className="lq-ms-help">
      <p className="lq-ms-help__lead">
        This panel reads the indicators that are <strong>already on the chart</strong> and sums them up. It adds no data.
      </p>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">1 · How a source becomes a vote</h4>
        <p>
          Each indicator is translated into a <strong>score out of 100</strong>. Then two thresholds decide its side.
        </p>
        <PipelineDiagram />
        <p>
          Above the high threshold, the source votes <strong>long</strong>. Below the low threshold, it votes <strong>short</strong>. In between, it is <strong>neutral</strong>.
        </p>
        <p className="lq-ms-help__note">Both thresholds are set source by source, in the gear.</p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">2 · The three boxes at the top: who votes what</h4>
        <p>
          They count the votes. Each box is the <strong>share of the total weight</strong> that reads the market that way.
        </p>
        <p>The three always add up to 100%. A source whose axis does not count in the signal does not vote here either.</p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">3 · The bottom box: the strength</h4>
        <p>
          The signal is a <strong>weighted average of the five axes</strong>, read from the long side.
        </p>
        <SignalScale band={band} />
        <p>
          Between <strong>{50 - band}</strong> and <strong>{50 + band}</strong>, it is neutral: the axes contradict each other too much to say anything.
        </p>
        <p>
          The percentage is flipped to the side it falls on. A signal of 26 shows as <strong>SHORT 74 %</strong>, because that is how it reads.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">4 · Why the two can disagree</h4>
        <p>
          Because they do not answer the same question. The vote says <strong>how many</strong> sources lean one way. The average says <strong>how strongly</strong>.
        </p>
        <DisagreementDiagram />
        <p>
          When the two diverge, that tells you something about the market: agreement without conviction, or an isolated conviction. <strong>It is not an inconsistency in the panel.</strong>
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">5 · Confirm over N sessions</h4>
        <p>
          A market crossing the neutral band really does alternate short, neutral, short. That is the market, not a flaw. But a reading that flickers is a reading you cannot decide anything on.
        </p>
        <p>
          The <strong>“Confirm over N sessions”</strong> box, under the signal line, holds back the verdict: a side is only named once it has been read the same way for <strong>N candles in a row</strong>.
        </p>
        <p>
          Until then, the line shows <strong>NEUTRAL</strong> — the honest name for “nothing has held long enough to be worth calling”. A counter on the right shows how far the pending side has got.
        </p>
        <p className="lq-ms-help__note">
          The colored zones follow the same rule, since they read the same function. At 3 sessions, a typical history goes from about 214 flips to 103; at 8, to about fifty.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">6 · The five axes</h4>
        <dl className="lq-ms-help__axes">
          {AXES_EN.map((axis) => (
            <div key={axis.label} className="lq-ms-help__axis">
              <dt>{axis.label}</dt>
              <dd>
                <strong>{axis.what}</strong>
                <span className="lq-ms-help__note"> {axis.reads}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="lq-ms-help__note">
          Clicking a row opens what fed it: which indicator, what it is worth, what that gives out of 100, its weight, and the calculation with this candle's numbers already filled in.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">7 · The colored zones</h4>
        <p>
          The “Highlight the zones” box tints the chart: <strong>green</strong> for long, <strong>gray</strong> for neutral, <strong>red</strong> for short.
        </p>
        <p>
          It is the same function that fills this panel, computed <strong>bar by bar</strong>. The color under a candle therefore says exactly what the panel would say when hovering it.
        </p>
      </section>

      <section className="lq-ms-help__section">
        <h4 className="lq-ms-help__title">8 · One candle at a time</h4>
        <p>
          Everything shown describes <strong>one</strong> candle: the last visible one, or the one under the pointer.
        </p>
        <p className="lq-ms-help__note">Its date is shown at the bottom of the panel.</p>
      </section>
    </div>
  );
}

/** The help in the interface language: French, or English (also for Spanish). */
function HelpBody({ settings }: { settings: MarketStateSettings }) {
  return getIndicatorLanguage() === "fr" ? <HelpBodyFr settings={settings} /> : <HelpBodyEn settings={settings} />;
}

export function MarketStateHelpModal({
  open,
  onClose,
  settings,
  detachedWindow,
  onDetach,
  onDetachedClose,
  themeSource,
}: MarketStateHelpModalProps) {
  if (detachedWindow !== null) {
    return (
      <DetachedWindow
        target={detachedWindow}
        themeSource={themeSource}
        title={uiText("Comprendre l'état du marché", "Understand the market state", "Entender el estado del mercado")}
        onClose={onDetachedClose}
        layout="page"
      >
        <HelpBody settings={settings} />
      </DetachedWindow>
    );
  }

  if (!open) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Comprendre l'état du marché", "Understand the market state", "Entender el estado del mercado")}
      size="wide"
      headerActions={
        <button
          type="button"
          className="lq-ms-help__detach"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onDetach}
          aria-label={uiText("Ouvrir dans une nouvelle fenêtre", "Open in a new window", "Abrir en una ventana nueva")}
          title={uiText("Ouvrir dans une nouvelle fenêtre", "Open in a new window", "Abrir en una ventana nueva")}
        >
          <DetachWindowIcon size={14} />
        </button>
      }
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <HelpBody settings={settings} />
    </Modal>
  );
}
