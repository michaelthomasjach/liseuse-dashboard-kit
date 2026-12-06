import { Modal } from "../../../../primitives/Modal";
import { DetachWindowIcon } from "../../../../icons";
import { DetachedWindow } from "../../components/DetachedWindow";
import "./Broker.css";
import { uiTable, uiText } from "../../uiText";

export interface BrokerHelpModalProps {
  open: boolean;
  onClose: () => void;
  /** The separate window this content has been moved to, when the host offers that. All four are
   *  optional together: detaching is a feature a host opts into, and one that does not should not
   *  have to invent three callbacks and a null to open a help dialog. Omitted, the modal simply
   *  has no "open in a window" button. */
  detachedWindow?: Window | null;
  onDetach?: () => void;
  onDetachedClose?: () => void;
  themeSource?: HTMLElement | null;
}

/** The three routes a signal can take, drawn. The difference between them is who decides, and that
 *  is easier to see than to read. */
function ModesDiagram() {
  return (
    <svg className="lq-broker-help__figure" viewBox="0 0 460 150" role="img" aria-label={uiText("Les trois modes de passage d'ordres", "The three order placement modes", "Los tres modos de envío de órdenes")}>
      <rect x="0" y="62" width="92" height="30" className="lq-broker-help__box" />
      <text x="46" y="81" textAnchor="middle" className="lq-broker-help__box-title">
        {uiText("signal", "signal", "señal")}
      </text>

      <path d="M96 77 H132" className="lq-broker-help__arrow" markerEnd="url(#lq-broker-arrow)" />

      <rect x="136" y="8" width="150" height="30" className="lq-broker-help__box" />
      <text x="211" y="27" textAnchor="middle" className="lq-broker-help__box-title">
        {uiText("Manuel", "Manual", "Manual")}
      </text>
      <rect x="136" y="62" width="150" height="30" className="lq-broker-help__box" />
      <text x="211" y="81" textAnchor="middle" className="lq-broker-help__box-title">
        {uiText("Confirmation", "Confirmation", "Confirmación")}
      </text>
      <rect x="136" y="116" width="150" height="30" className="lq-broker-help__box lq-broker-help__box--live" />
      <text x="211" y="135" textAnchor="middle" className="lq-broker-help__box-title">
        {uiText("Automatique", "Automatic", "Automático")}
      </text>

      <path d="M290 23 H336" className="lq-broker-help__arrow" markerEnd="url(#lq-broker-arrow)" />
      <path d="M290 77 H336" className="lq-broker-help__arrow" markerEnd="url(#lq-broker-arrow)" />
      <path d="M290 131 H336" className="lq-broker-help__arrow" markerEnd="url(#lq-broker-arrow)" />

      <text x="342" y="27" className="lq-broker-help__box-sub">
        {uiText("un ticket, vous cliquez", "a ticket, you click", "un ticket, haces clic")}
      </text>
      <text x="342" y="72" className="lq-broker-help__box-sub">
        {uiText("un compte à rebours,", "a countdown,", "una cuenta atrás,")}
      </text>
      <text x="342" y="85" className="lq-broker-help__box-sub">
        {uiText("abandonné s'il expire", "dropped if it expires", "abandonada si expira")}
      </text>
      <text x="342" y="135" className="lq-broker-help__box-sub">
        {uiText("parti, si armé", "sent, if armed", "enviada, si está armado")}
      </text>

      <defs>
        <marker id="lq-broker-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="var(--lq-color-text-muted)" />
        </marker>
      </defs>
    </svg>
  );
}

/** L'explication dans la langue de l'interface (l'anglais pour l'espagnol, pas encore traduit). */
function HelpBody() {
  return uiTable({ fr: <HelpBodyFr />, en: <HelpBodyEn /> });
}

function HelpBodyFr() {
  return (
    <div className="lq-broker-help">
      <p className="lq-broker-help__lead">
        Cette bibliothèque <strong>ne se connecte à aucun courtier</strong> et n&apos;en fournit aucun.
      </p>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">1 · Qui fait quoi</h4>
        <p>
          Elle affiche les formulaires, assemble les ordres, applique vos plafonds et tient le journal. Tous les appels
          qui sortent du navigateur appartiennent à l&apos;application qui l&apos;utilise, via un{" "}
          <strong>adaptateur</strong> qu&apos;elle fournit.
        </p>
        <p>
          Ce n&apos;est pas une limite à contourner, c&apos;est la conception. Une bibliothèque front qui garderait vos
          identifiants les garderait <strong>dans un navigateur</strong>, lisibles par quiconque ouvre les outils de
          développement. Et une bibliothèque front qui passerait les ordres elle-même les passerait depuis une page que
          n&apos;importe qui peut inspecter.
        </p>
        <p className="lq-broker-help__note">
          Ce que vous tapez dans la fenêtre de connexion part directement à cet adaptateur. Rien n&apos;est conservé
          ici : ni au-delà de la fenêtre, ni dans le navigateur.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">2 · Les trois modes</h4>
        <ModesDiagram />
        <p>
          <strong>Manuel</strong> — un signal prépare un ticket pré-rempli. Rien ne part sans un clic.
        </p>
        <p>
          <strong>Confirmation</strong> — un signal ouvre un ordre en attente avec un compte à rebours. Non confirmé à
          temps, il est <strong>abandonné, jamais envoyé en retard</strong> : le marché sur lequel il a été calculé
          n&apos;existe plus.
        </p>
        <p>
          <strong>Automatique</strong> — un signal part, tant que l&apos;automatisation est <strong>armée</strong>.
          C&apos;est le seul mode qui peut engager de l&apos;argent sans personne devant l&apos;écran.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">3 · L&apos;armement</h4>
        <p>
          Le mode automatique ne suffit pas : il faut l&apos;armer. L&apos;armement <strong>survit au rechargement de
          la page</strong> — c&apos;est un choix de configuration assumé, et cela veut dire qu&apos;un onglet rouvert
          peut recommencer à passer des ordres sans action de votre part.
        </p>
        <p>
          C&apos;est pourquoi le bandeau d&apos;armement est ce qu&apos;il y a de plus visible dans le panneau, et
          pourquoi il rappelle l&apos;environnement. Il se désarme seul dans quatre cas :
        </p>
        <ul className="lq-broker-help__list">
          <li>un plafond dépassé,</li>
          <li>un ordre rejeté par le courtier,</li>
          <li>un changement de mode,</li>
          <li>une déconnexion.</li>
        </ul>
        <p className="lq-broker-help__note">
          Le bouton <strong>« Tout couper »</strong> désarme, abandonne ce qui attendait et revient en manuel. Il ne
          ferme <em>pas</em> vos positions : fermer est une opération de marché à part entière, et un bouton de sécurité
          qui vend tout seul n&apos;est pas une sécurité.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">4 · Les plafonds</h4>
        <p>Ils s&apos;appliquent à tout, quel que soit le mode, et sont demandés à la connexion.</p>
        <ul className="lq-broker-help__list">
          <li>
            <strong>Taille max. par ordre</strong> — au-delà, refusé.
          </li>
          <li>
            <strong>Ordres par jour</strong> — tentatives comprises : un ordre rejeté par le courtier a quand même
            consommé un essai, et une stratégie qui se fait rejeter cinquante fois est exactement ce à quoi sert ce
            plafond.
          </li>
          <li>
            <strong>Perte max. du jour</strong> — calculée sur le résultat que <em>votre</em> application rapporte.
            Cette bibliothèque ne voit aucune exécution ; si l&apos;information n&apos;est pas transmise, le panneau
            affiche « perte du jour inconnue » plutôt que de laisser croire à un garde-fou qui ne peut pas se
            déclencher.
          </li>
          <li>
            <strong>Risque max. par ordre</strong> — taille × distance au stop. Inconnu si le courtier ne donne pas la
            valeur du tick, et un risque inconnu est affiché comme tel, jamais comme zéro.
          </li>
        </ul>
        <p>
          En mode automatique, deux choses de plus sont <strong>exigées</strong> : un stop, et un risque chiffrable. Ce
          sont les deux que quelqu&apos;un devant l&apos;écran aurait remarquées.
        </p>
        <p className="lq-broker-help__note">
          Ces deux exigences valent tant que le mode est automatique, y compris pour un ordre que vous tapez vous-même :
          le mode décrit le régime dans lequel se trouve la connexion, pas seulement la provenance d&apos;un ordre.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">5 · Doublons et ré-essais</h4>
        <p>
          Chaque ordre porte un <strong>identifiant client</strong> généré une fois. Renvoyé tel quel à chaque
          tentative, il permet à un courtier qui l&apos;honore de ne pas ouvrir deux positions à partir d&apos;une seule
          intention — un double-clic, un ré-essai après un délai d&apos;attente.
        </p>
        <p>
          <strong>Aucun ré-essai automatique.</strong> Un ordre en échec est signalé et s&apos;arrête là : cette
          bibliothèque ne peut pas savoir si un ordre expiré est réellement passé, et se tromper là-dessus coûte de
          l&apos;argent.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">6 · Le journal</h4>
        <p>
          Toutes les tentatives y figurent, <strong>y compris celles refusées ici</strong>, avant d&apos;atteindre le
          courtier. « Pourquoi rien ne s&apos;est passé » est la question que cette fonctionnalité recevra le plus
          souvent, et un journal qui n&apos;enregistre que les succès ne peut pas y répondre.
        </p>
      </section>
    </div>
  );
}

/** The same explanation in English (also shown for Spanish, which has no translation of this article yet). */
function HelpBodyEn() {
  return (
    <div className="lq-broker-help">
      <p className="lq-broker-help__lead">
        This library <strong>connects to no broker</strong> and ships none.
      </p>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">1 · Who does what</h4>
        <p>
          It shows the forms, builds the orders, applies your limits and keeps the log. Every call that leaves the
          browser belongs to the application using it, through an <strong>adapter</strong> that application provides.
        </p>
        <p>
          This is not a limitation to work around, it is the design. A front-end library that kept your credentials
          would keep them <strong>in a browser</strong>, readable by anyone who opens the developer tools. And a
          front-end library that placed orders itself would place them from a page anyone can inspect.
        </p>
        <p className="lq-broker-help__note">
          What you type in the connection window goes straight to that adapter. Nothing is kept here: neither beyond
          the window nor in the browser.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">2 · The three modes</h4>
        <ModesDiagram />
        <p>
          <strong>Manual</strong> — a signal prepares a pre-filled ticket. Nothing goes out without a click.
        </p>
        <p>
          <strong>Confirmation</strong> — a signal opens a pending order with a countdown. Not confirmed in time, it is{" "}
          <strong>dropped, never sent late</strong>: the market it was computed on no longer exists.
        </p>
        <p>
          <strong>Automatic</strong> — a signal goes out, as long as automation is <strong>armed</strong>. It is the
          only mode that can commit money with nobody in front of the screen.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">3 · Arming</h4>
        <p>
          Automatic mode is not enough: it has to be armed. Arming <strong>survives a page reload</strong> — a
          deliberate configuration choice, which means a reopened tab can start placing orders again without any action
          on your part.
        </p>
        <p>
          That is why the armed banner is the most visible thing in the panel, and why it states the environment. It
          disarms on its own in four cases:
        </p>
        <ul className="lq-broker-help__list">
          <li>a limit exceeded,</li>
          <li>an order rejected by the broker,</li>
          <li>a change of mode,</li>
          <li>a disconnection.</li>
        </ul>
        <p className="lq-broker-help__note">
          The <strong>“Kill switch”</strong> button disarms, drops whatever was pending and returns to manual. It does{" "}
          <em>not</em> close your positions: closing is a market operation in its own right, and a safety button that
          sells on its own is no safety.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">4 · Limits</h4>
        <p>They apply to everything, whatever the mode, and are asked for at connection time.</p>
        <ul className="lq-broker-help__list">
          <li>
            <strong>Max. size per order</strong> — beyond it, rejected.
          </li>
          <li>
            <strong>Orders per day</strong> — attempts included: an order rejected by the broker still used up an
            attempt, and a strategy that gets rejected fifty times is exactly what this limit is for.
          </li>
          <li>
            <strong>Max. daily loss</strong> — computed on the P&amp;L that <em>your</em> application reports. This
            library sees no fills; if the information is not passed on, the panel shows “daily loss unknown” rather than
            suggest a safeguard that cannot trigger.
          </li>
          <li>
            <strong>Max. risk per order</strong> — size × distance to the stop. Unknown if the broker does not report the
            tick value, and an unknown risk is shown as such, never as zero.
          </li>
        </ul>
        <p>
          In automatic mode, two more things are <strong>required</strong>: a stop, and a risk that can be computed.
          They are the two things someone in front of the screen would have noticed.
        </p>
        <p className="lq-broker-help__note">
          Both requirements hold as long as the mode is automatic, including for an order you type yourself: the mode
          describes the regime the connection is in, not only where an order comes from.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">5 · Duplicates and retries</h4>
        <p>
          Each order carries a <strong>client identifier</strong> generated once. Sent back unchanged with every
          attempt, it lets a broker that honours it avoid opening two positions from a single intention — a double
          click, a retry after a timeout.
        </p>
        <p>
          <strong>No automatic retry.</strong> A failed order is reported and stops there: this library cannot know
          whether an expired order actually went through, and getting that wrong costs money.
        </p>
      </section>

      <section className="lq-broker-help__section">
        <h4 className="lq-broker-help__title">6 · The log</h4>
        <p>
          Every attempt is listed, <strong>including those rejected here</strong>, before reaching the broker. “Why did
          nothing happen?” is the question this feature will get most often, and a log that records only successes
          cannot answer it.
        </p>
      </section>
    </div>
  );
}

export function BrokerHelpModal({ open, onClose, detachedWindow = null, onDetach, onDetachedClose, themeSource = null }: BrokerHelpModalProps) {
  // Both, not just the window: the detached view needs somewhere to report its own closing, and a
  // host that gave a window but no `onDetachedClose` would leave it unclosable from inside.
  if (detachedWindow !== null && onDetachedClose !== undefined) {
    return (
      <DetachedWindow target={detachedWindow} themeSource={themeSource} title={uiText("Passage d'ordres", "Order placement", "Envío de órdenes")} onClose={onDetachedClose} layout="page">
        <HelpBody />
      </DetachedWindow>
    );
  }
  if (!open) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Passer des ordres depuis une stratégie", "Placing orders from a strategy", "Enviar órdenes desde una estrategia")}
      size="wide"
      headerActions={
        // No button at all when the host did not offer detaching — an affordance for a feature
        // that is not there is worse than its absence.
        onDetach === undefined ? undefined : (
          <button
            type="button"
            className="lq-broker__header-help"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onDetach}
            aria-label={uiText("Ouvrir dans une nouvelle fenêtre", "Open in a new window", "Abrir en una nueva ventana")}
            title={uiText("Ouvrir dans une nouvelle fenêtre", "Open in a new window", "Abrir en una nueva ventana")}
          >
            <DetachWindowIcon size={14} />
          </button>
        )
      }
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <HelpBody />
    </Modal>
  );
}
