import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";
import { getIndicatorLanguage, type IndicatorLanguage } from "./indicatorLanguage";
import { INDICATOR_DESCRIPTIONS_EN, VOLUME_DESCRIPTION_EN } from "./indicatorDescriptions.en";

/** Plain-language "how this works" text for the info icon next to each row in the "Ajouter un
 *  indicateur" picker (see IndicatorModals.tsx) — deliberately separate from indicatorCatalog.ts's
 *  own `label` (a short name) and the doc comments throughout indicators.ts (for maintainers, not
 *  end users). "custom" has no entry here — a caller's own CustomIndicatorDef is something this
 *  library knows nothing about, so its row gets no info icon at all rather than a guess.
 *
 *  ## The shape these are written in
 *
 *  Rendered by `InfoText`, which reads a small dialect documented in `components/infoTextSyntax.ts`:
 *  `## ` parts, `### ` cases, `#### ` minor titles (inside boxes and columns, where the help page never
 *  splits), bulleted / numbered / nested lists, `**bold**`, `*italic*`, `++underline++` (rare emphasis),
 *  semantic colours `[text]{.up|.down|.warn|.accent|.muted}`, tinted boxes `:::note|warn|up|down Title`
 *  … `:::`, two columns `:::columns` … `|||` … `:::`, text beside its picture `:::side` (`:::side left`),
 *  and `[[illustration:id|Caption]]`. Keep paragraphs short (two or three sentences), one idea each;
 *  a box or a colour only where it helps the reader find something, never on every paragraph.
 *
 *  Every entry follows the same four beats, because the reader is always asking the same four
 *  questions in the same order:
 *
 *  1. an opening sentence that says what the thing **is** — in bold, because a reader who reads
 *     one line reads that one;
 *  2. *Comment ça se lit* — what to actually look at;
 *  3. *Ce qu'il ne dit pas* — the limit, stated as plainly as the promise. An explanation that only
 *     sells is an explanation that will be believed past the point where it is true;
 *  4. *Réglages* — what is adjustable, and what changing it costs.
 *
 *  Bold carries emphasis, italic names a term (*range vrai*, *squeeze*). Keeping those two apart is
 *  what stops either of them meaning nothing. */
export const VOLUME_DESCRIPTION = `**Le volume est la quantité de titres échangés durant chaque bougie**, en histogramme dans son propre panneau sous les prix.

Chaque barre reprend la couleur de sa bougie :

- [teinte de hausse]{.up} quand la clôture est supérieure ou égale à l'ouverture ;
- [teinte de baisse]{.down} sinon.

On voit ainsi d'un coup d'œil si l'activité s'est concentrée sur des séances de progression ou de repli.

## Pourquoi il compte

C'est **la seule donnée du graphique qui ne se déduit pas des prix**.

:::note L'idée clé
Le volume mesure la participation réelle des intervenants : il sert à **valider ou invalider ce que les prix racontent**.
:::

## Les lectures classiques

:::columns
:::up Une cassure sur volume élevé
Nettement au-dessus de la moyenne récente, elle est bien plus crédible qu'une cassure dans l'indifférence.
:::
|||
:::warn Une hausse sur volumes déclinants
Un mouvement porté par de moins en moins de monde : souvent une fin de course.
:::
:::

**Un pic isolé après une longue baisse** marque fréquemment une *capitulation*, c'est-à-dire un point de bascule.

## Ce qu'il ne dit pas

- **Des pics sans signal** : les volumes gonflent naturellement autour des publications de résultats et des échéances de marché.
- **Une lecture toujours relative** : on le compare à sa propre moyenne récente, sur le même instrument. Les niveaux absolus ne se comparent ni d'un titre à l'autre, ni d'une place à l'autre.
- **Pas partout** : certains instruments, comme les indices ou les devises, n'ont [pas de volume réellement exploitable]{.warn}.

## Réglages

Le panneau peut être replié pour libérer de la place sans perdre le réglage.`;

export const INDICATOR_DESCRIPTIONS: Partial<Record<IndicatorKind, string>> = {
  sma: `**La moyenne mobile simple (SMA, pour *Simple Moving Average*) est la moyenne des N dernières clôtures, recalculée à chaque bougie.**

Chaque bougie de la fenêtre pèse exactement pareil. À chaque nouvelle bougie, la plus récente entre dans le calcul et la plus ancienne en sort.

Le résultat est une ligne lissée, posée sur les prix, qui suit la tendance de fond en gommant les à-coups. Elle sert à :

- identifier le **sens de la tendance** ;
- repérer des **supports et résistances dynamiques** ;
- construire des **signaux de croisement**, avec le prix ou avec une autre moyenne.

C'est aussi la brique de base de nombreux autres indicateurs, à commencer par les bandes de Bollinger.

## Histoire

La moyenne mobile n'a pas d'inventeur attitré : c'est un outil ancien de la statistique, qui lisse une série chiffrée pour en faire ressortir la tendance. Les analystes de marché l'ont adoptée dans la première moitié du XXe siècle, quand elle se calculait encore à la main.

Elle s'est imposée avec les premiers systèmes de suivi de tendance des années 1950 et 1960, dont ceux de **Richard Donchian**, bâtis sur des croisements de moyennes, et avec les règles de lecture du prix face à la moyenne de 200 jours popularisées par **Joseph Granville**.

Les moyennes de **50 et de 200 séances** sont depuis devenues des repères que tout le marché regarde.

## Les bases

On choisit une période, **20 bougies** par défaut. À chaque bougie, la moyenne des 20 dernières clôtures donne un point ; reliés entre eux, ces points forment la ligne.

:::note Le retard
Comme toutes les bougies comptent autant, la moyenne représente le prix « typique » de la période, avec un retard d'environ **la moitié de celle-ci** : une SMA 20 décrit en gros où se trouvait le marché il y a dix bougies.
:::

#### Trois choses se lisent

1. **La pente** : elle monte, descend ou s'aplatit, et donne le sens de la tendance sur l'horizon choisi.
2. **La position du prix** : au-dessus de la ligne, le marché est [porteur]{.up} ; en dessous, il est [vendeur]{.down}.
3. **L'écart entre le prix et la ligne** : un prix très éloigné de sa moyenne signale un mouvement étiré, qui revient souvent vers elle.

La période fixe l'horizon. Une moyenne courte (10 à 20) colle au prix et réagit vite ; une moyenne longue (100 ou 200) ne retient que la tendance de fond. On combine souvent deux ou trois périodes sur le même graphique.

Particularité de la moyenne simple : quand une clôture très éloignée sort de la fenêtre, la ligne peut bouger alors que le prix du jour n'a presque pas varié. C'est l'*effet de sortie*, que la moyenne exponentielle n'a pas.

:::note Astuce : sur un autre indicateur
La moyenne se pose aussi sur un panneau : clic droit sur le RSI, le volume ou un autre indicateur, puis « Ajouter un indicateur sur… ». Elle se calcule alors sur la série de ce panneau (**14 bougies** par défaut), par exemple pour lisser le RSI ou repérer un volume supérieur à sa moyenne.
:::

## Ce qu'il faut rechercher

### Confirmation d'une tendance haussière

:::side
Dans une hausse saine, le prix reste au-dessus de la moyenne, la pente monte, et les replis viennent s'appuyer sur la ligne avant de repartir : elle joue le rôle de [support dynamique]{.up}.

Tant que ces appuis tiennent, la tendance est intacte. Une clôture nette sous la moyenne, suivie d'une pente qui s'aplatit, est le premier signe d'essoufflement.

En tendance baissière, c'est symétrique : la moyenne sert de résistance aux rebonds.

[[illustration:example-sma-uptrend|Tendance haussière : le prix reste au-dessus de la SMA 20, et les consolidations viennent s'appuyer dessus.]]
:::

### Croisement de deux moyennes

:::columns
:::up Croix dorée
La moyenne courte repasse **au-dessus** de la longue : les prix récents dépassent ceux de la période plus large, la tendance reprend à la hausse.
:::
|||
:::down Croix de la mort
La moyenne courte passe **sous** la longue : la tendance s'est retournée à la baisse.
:::
:::

Ces noms sont réservés, au sens strict, au couple 50 / 200 séances.

:::side left
Ce signal arrive [toujours après le sommet ou le creux]{.warn} : il confirme un retournement plus qu'il ne l'annonce.

[[illustration:example-sma-crossover|Retournement : la SMA 20 passe sous la SMA 50 près de vingt bougies après le sommet.]]
:::

### Franchissement par le prix

Le signal le plus simple est une clôture qui franchit la moyenne. Une clôture au-dessus d'une moyenne descendante attire l'attention sur une possible fin de baisse ; elle gagne en crédibilité si la pente se retourne ensuite.

Sur une moyenne longue, ces franchissements sont rares et significatifs ; sur une moyenne courte, fréquents et bien moins fiables.

### Marché sans tendance

:::side
Quand la moyenne s'aplatit et que le prix la traverse dans un sens puis dans l'autre, le marché est en range.

Les croisements se succèdent, chacun arrivant après le mouvement qu'il prétend signaler : c'est [le terrain où la moyenne mobile fait perdre de l'argent]{.warn}. Mieux vaut alors lire plutôt les bornes du range.

[[illustration:example-sma-range|Range : les SMA 20 et 50 ondulent sans direction et se croisent à répétition, chaque signal arrivant trop tard.]]
:::

## Résumé

:::note
La SMA est l'outil de tendance le plus simple et le plus universel : **sa pente donne le sens, la position du prix le biais, ses croisements les changements de régime**. Son lissage régulier en fait une référence stable, partagée par tout le marché, au prix d'un retard important.
:::

Elle se complète bien :

- d'une **EMA**, plus réactive ;
- d'un indicateur qui dit s'il y a vraiment une tendance (**ADX**, **Choppiness Index**) ;
- des **bandes de Bollinger**, qui ajoutent la dispersion autour de cette même moyenne.

## Ce qu'elle ne dit pas

:::warn En retard par construction
Elle ne réagit qu'une fois le mouvement entamé, d'autant plus tard que la période est longue. Elle ne prévoit rien, elle résume le passé.
:::

Dans un marché sans direction, elle se fait traverser en permanence et ses signaux se contredisent.

Enfin, **seules les clôtures comptent** : elle ignore les volumes et les extrêmes atteints en cours de séance.`,

  ema: `**La moyenne mobile exponentielle (EMA, pour *Exponential Moving Average*) est une moyenne des clôtures qui donne plus de poids aux plus récentes.**

Chaque nouvelle clôture entre dans le calcul avec un poids fixe, qui dépend de la période. Le poids des clôtures plus anciennes décroît ensuite de façon exponentielle, sans jamais tomber tout à fait à zéro.

Elle se lit exactement comme une moyenne simple (pente, position du prix, croisements), mais elle **colle davantage au prix** et signale un retournement plus tôt. On la privilégie quand la réactivité compte :

- sur les unités de temps courtes ;
- pour les signaux de croisement ;
- comme brique d'autres indicateurs, à commencer par le *MACD*.

## Histoire

Le lissage exponentiel vient de la statistique appliquée et de la prévision. Il a été formalisé dans les années 1950, notamment par **Robert G. Brown** pour prévoir la demande et gérer des stocks, puis par **Charles Holt**, qui l'a étendu aux séries en tendance.

Son intérêt pratique était décisif avant l'informatique : il suffit de connaître la valeur précédente et la nouvelle donnée, sans garder toute la fenêtre en mémoire.

Les analystes techniques l'ont adopté à mesure que les calculs se sont automatisés. Le MACD de **Gerald Appel**, construit à la fin des années 1970 sur la différence de deux moyennes exponentielles, a largement contribué à le diffuser.

## Les bases

On choisit une période, **20** par défaut. Le calcul démarre sur la moyenne simple des N premières clôtures ; ensuite, à chaque bougie, la moyenne fait un pas vers la nouvelle clôture, d'autant plus grand que la période est courte.

:::columns
#### EMA 20
La dernière clôture pèse environ [9,5 %]{.accent}.
|||
#### EMA 50
La dernière clôture pèse environ [4 %]{.accent}.
:::

Ce poids (2 / (N + 1)) n'est pas arbitraire : il donne à l'EMA **le même âge moyen des données** qu'une moyenne simple de même période. Les deux se comparent donc à horizon égal, l'exponentielle restant plus sensible aux dernières bougies.

:::note Pas d'effet de sortie
Contrairement à la moyenne simple, **aucune donnée ne sort brutalement de la fenêtre** : la ligne ne bouge que sous l'effet des nouvelles clôtures.
:::

La lecture est celle de toute moyenne mobile : la pente donne le sens de la tendance, la position du prix le biais, l'écart entre les deux l'étirement du mouvement.

Les périodes les plus suivies sont **9, 12 et 26** (ces deux-là sont celles du MACD), **20, 50 et 200**. Comme la SMA, l'EMA se pose aussi sur un panneau (clic droit, « Ajouter un indicateur sur… »), par exemple pour lisser un RSI ; elle y démarre à 14.

## Ce qu'il faut rechercher

### Une réaction plus rapide que la moyenne simple

:::side
Au sommet ou au creux d'un mouvement, l'EMA s'infléchit **avant la SMA** de même période et se fait franchir par le prix plus tôt.

Cette avance de quelques bougies fait tout son intérêt : elle confirme un retournement plus vite, au prix d'une sensibilité accrue aux simples respirations du marché.

[[illustration:example-ema-reversal|Retournement : l'EMA 20 se retourne avant la SMA 20 et accompagne la baisse de plus près.]]
:::

### Croisement de deux EMA

:::columns
:::up Courte au-dessus de la longue
Une accélération haussière.
:::
|||
:::down Courte sous la longue
Une accélération baissière.
:::
:::

:::side left
Les couples courants : 9 et 21, 12 et 26, 20 et 50. Le signal arrive plus tôt qu'avec deux moyennes simples : [un avantage en tendance]{.up}, [un inconvénient en range]{.warn}, où les faux croisements se multiplient.

Le MACD n'est rien d'autre que l'écart entre deux EMA, tracé dans un panneau.

[[illustration:example-ema-crossover|Retournement : l'EMA 9 passe sous l'EMA 21 une dizaine de bougies après le sommet, en un seul croisement net.]]
:::

### Support dynamique en tendance

Dans une tendance installée, l'EMA 20 ou 21 sert souvent de zone d'appui : les replis viennent la toucher, puis le mouvement reprend.

Une clôture franche de l'autre côté, suivie d'un retournement de la pente, signale que la tendance perd sa structure.

### Écart au prix

Plus le prix s'éloigne de son EMA, plus le mouvement est étiré. Un écart exceptionnel par rapport à ce que le titre fait d'habitude précède souvent une pause ou un retour vers la moyenne, **sans dire quand**.

## Résumé

:::note
L'EMA est la moyenne mobile de qui veut de la réactivité : **même lecture que la SMA, mais un signal plus précoce et pas d'effet de sortie**. Elle est la base du MACD et de nombreux systèmes de croisement.
:::

Elle se complète :

- d'une **SMA plus lente** pour la tendance de fond ;
- d'un **filtre de régime** (ADX, Choppiness Index) pour écarter les faux signaux ;
- d'un **oscillateur** comme le RSI pour juger de l'élan.

## Ce qu'elle ne dit pas

:::warn Le revers de la réactivité
Ce qui la rend plus réactive la rend aussi **plus bruyante** : davantage de faux croisements en consolidation, pour exactement la même raison qu'elle est plus rapide en tendance.
:::

Elle reste une moyenne : en retard sur le prix, descriptive et non prédictive.

Et ses premières valeurs dépendent du point de départ de l'historique chargé : deux historiques de longueurs différentes donnent des valeurs très légèrement différentes au début, l'écart s'effaçant au fil des bougies.`,

  wma: `**La moyenne mobile pondérée (WMA, pour *Weighted Moving Average*) donne à chaque clôture un poids proportionnel à sa fraîcheur** : 1 pour la plus ancienne de la fenêtre, 2 pour la suivante, et ainsi de suite jusqu'à N pour la plus récente.

Comme l'exponentielle, elle privilégie le passé proche, mais avec une **coupure nette** : au-delà de N bougies, une donnée ne compte plus du tout, là où l'exponentielle en garde toujours une trace.

Elle sert, comme toute moyenne mobile, à lire le sens de la tendance, à situer le prix par rapport à elle et à produire des signaux de croisement, avec une ligne qui reste **plus proche du prix** que celle d'une moyenne simple.

## Histoire

La moyenne pondérée n'a pas d'inventeur attitré : donner un poids décroissant aux données anciennes est l'une des façons les plus simples de privilégier l'information récente. Elle fait partie des moyennes de base décrites par les manuels d'analyse technique.

Sa notoriété récente tient surtout aux indicateurs qui l'utilisent comme brique, en particulier la *Hull Moving Average*, proposée par l'Australien **Alan Hull** au milieu des années 2000, qui combine plusieurs moyennes pondérées pour réduire le retard.

## Les bases

On choisit une période, **20** par défaut. Pour une WMA 20, la dernière clôture pèse **20 fois plus** que la plus ancienne de la fenêtre, et les poids décroissent régulièrement entre les deux. La somme pondérée est divisée par le total des poids, si bien que la moyenne reste à l'échelle des prix.

#### Les trois moyennes, à période égale

- la **simple** donne le même poids à toutes les clôtures : c'est la plus lente ;
- l'**exponentielle** privilégie les dernières, mais garde une trace de tout l'historique ;
- la **pondérée** privilégie aussi les dernières et oublie tout ce qui précède la fenêtre.

:::note La plus réactive des trois
L'âge moyen des données de la WMA est d'environ **un tiers de la période**, contre la moitié pour les deux autres.
:::

Elle ne connaît qu'en atténué l'effet de sortie de la moyenne simple : la clôture qui quitte la fenêtre n'avait que le poids le plus faible, son départ fait donc peu bouger la ligne.

La lecture est celle de toute moyenne mobile : la pente, les franchissements du prix, les croisements entre deux périodes. Elle se pose aussi sur un panneau (clic droit, « Ajouter un indicateur sur… »), par exemple sur le RSI ou le volume ; elle y démarre à 14.

## Ce qu'il faut rechercher

### Un retournement repéré tôt

:::side
Au sommet d'une tendance, la WMA s'infléchit et se fait traverser par le prix **plus tôt qu'une SMA** de même période, puis accompagne la baisse de plus près.

C'est ce qui justifie son choix : réduire le retard sans passer à une période plus courte, qui serait plus bruyante encore.

[[illustration:example-wma-reversal|Retournement : la WMA 20 se retourne et suit la baisse nettement avant la SMA 20.]]
:::

### Pente et position du prix

:::columns
:::up Tendance haussière
Pente montante, prix au-dessus.
:::
|||
:::down Tendance baissière
Pente descendante, prix en dessous.
:::
:::

Un prix qui repasse de l'autre côté d'une WMA dont la pente s'est **déjà retournée** est un signal plus solide qu'un franchissement isolé, qui n'est souvent qu'une respiration.

### Croisements

Une WMA courte qui croise une WMA longue, ou une WMA qui croise une SMA de même période, sert de signal de changement de tendance.

Comme la WMA est rapide, ces croisements arrivent tôt, mais ils sont aussi [plus nombreux en marché hésitant]{.warn}.

## Résumé

:::note
La WMA est une moyenne mobile réactive, qui **privilégie linéairement les clôtures récentes et oublie tout le reste**. Elle convient à qui veut une ligne proche du prix sans le bruit d'une période très courte.
:::

Elle se complète d'une moyenne plus lente pour la tendance de fond, et d'un filtre de régime (ADX, Choppiness Index) pour écarter les signaux pris en range.

## Ce qu'elle ne dit pas

La même chose que ses deux sœurs : elle **décrit ce qui vient de se passer**, elle n'anticipe rien, et elle perd toute utilité en marché sans direction.

:::warn Le revers de la réactivité
Comme l'exponentielle, elle produit davantage de faux signaux dès que le marché hésite.
:::`,

  vwap: `**Le VWAP (*Volume Weighted Average Price*, prix moyen pondéré par les volumes) est le prix moyen réellement payé pour un titre sur la période**, chaque bougie comptant à hauteur du nombre de titres qui y ont été échangés.

Une séance très active pèse donc beaucoup plus qu'une séance creuse : ce n'est pas une moyenne de cotations, c'est une moyenne de *transactions*.

Il sert de **référence de prix équitable** : il dit si le prix actuel est au-dessus ou en dessous de ce que les acheteurs ont payé en moyenne, et donc qui, des acheteurs ou des vendeurs de la période, est en position de force.

## Histoire

Le VWAP est né dans les salles de marché institutionnelles des années 1980, comme **étalon de la qualité d'exécution** : un gérant qui achète un gros bloc d'actions en plusieurs fois compare son prix moyen au VWAP de la journée.

Des travaux universitaires sur le coût des transactions l'ont ensuite adopté comme mesure de référence, et les ordres exécutés « au VWAP » sont devenus un service standard des courtiers.

Les traders particuliers l'ont repris plus tard comme niveau de lecture du graphique, surtout en intraday.

## Les bases

Pour chaque bougie, on prend un prix représentatif, la moyenne du plus haut, du plus bas et de la clôture, multiplié par le volume échangé. On additionne ces montants et on divise par le volume total : on obtient **le prix moyen auquel les titres ont changé de mains**.

:::warn Un calcul cumulatif
Ici, le cumul part de **la première bougie de l'historique chargé** et n'est jamais remis à zéro, ni par séance, ni par jour, contrairement au VWAP de séance des plateformes intraday.

Plus l'historique est long, moins chaque nouvelle bougie pèse, et plus la ligne devient inerte. C'est aussi pourquoi il n'a pas de période à régler.
:::

Il est donc bien plus parlant sur une fenêtre courte ou en intraday que sur plusieurs années de bougies quotidiennes.

#### La lecture

- **prix au-dessus du VWAP** : les acheteurs de la période sont en moyenne gagnants, [la pression est acheteuse]{.up} ;
- **prix en dessous** : ils sont perdants, [la pression est vendeuse]{.down} ;
- **prix qui revient sur le VWAP** : le marché teste le prix « équitable » de la période, un niveau surveillé à la fois comme support et comme résistance.

## Ce qu'il faut rechercher

### Un prix durablement au-dessus

:::side
Une tendance haussière installée maintient le prix au-dessus du VWAP : les replis s'arrêtent avant de le toucher, ou rebondissent dessus. Tant que c'est le cas, [les acheteurs gardent la main]{.up}.

Un prix durablement en dessous caractérise, symétriquement, une tendance baissière.

[[illustration:example-vwap-uptrend|Tendance haussière : le prix reste au-dessus du VWAP, qui monte lentement sous les cours.]]
:::

### Le retour vers le VWAP

Après un mouvement rapide qui éloigne le prix du VWAP, un retour vers lui est fréquent : c'est le niveau autour duquel s'est fait l'essentiel des échanges.

Les intervenants le surveillent comme zone d'achat sur repli en tendance haussière, ou de vente sur rebond en tendance baissière. Un franchissement franc, sur des volumes en hausse, signale au contraire que **le rapport de force change**.

### Un marché en équilibre

:::side left
Quand le prix oscille de part et d'autre d'un VWAP presque plat, personne ne domine.

Le VWAP marque alors le centre de gravité du range, et ses franchissements [n'ont guère de valeur de signal]{.warn}.

[[illustration:example-vwap-range|Range : le VWAP s'aplatit au centre de la zone et le prix le traverse dans les deux sens.]]
:::

### Une référence d'exécution

Pour qui doit acheter ou vendre une position, le VWAP est un étalon : **acheter sous le VWAP ou vendre au-dessus**, c'est avoir fait mieux que le prix moyen du marché sur la période.

## Résumé

:::note
Le VWAP résume en une ligne **le prix moyen réellement payé**, en tenant compte de l'activité. Il sert de niveau d'équilibre, de support ou de résistance dynamique, et d'étalon d'exécution.
:::

Cumulatif ici, il est surtout utile sur des historiques courts. Il se complète :

- du **volume** lui-même ;
- d'un profil de marché (**TPO**) pour voir où le prix a passé son temps ;
- d'une **moyenne mobile** pour la tendance.

## Ce qu'il ne dit pas

Deux points propres à cette implémentation, et le premier compte beaucoup :

- le calcul est **cumulatif depuis la première bougie de l'historique chargé** : sur un long historique, il ne bouge presque plus et ne reflète plus le marché récent ;
- il s'appuie sur les volumes, et [n'a aucun sens sans eux]{.warn} (indices, certaines devises) : sans volume, rien n'est tracé.

Il ne donne enfin aucune direction à lui seul : c'est un niveau de référence, pas un signal.`,

  bollinger: `**Les bandes de Bollinger encadrent le prix entre deux enveloppes qui s'écartent ou se resserrent selon sa volatilité.**

Trois lignes, calculées sur la même fenêtre :

- au centre, la **médiane** : une moyenne mobile simple ;
- de part et d'autre, une **bande haute** et une **bande basse**, placées à un nombre choisi d'*écarts-types* de cette moyenne.

:::note L'idée clé
L'écart-type mesure la dispersion des clôtures : **les bandes se resserrent quand le marché se calme, et s'écartent quand il s'agite**.
:::

L'indicateur sert à mesurer la volatilité, à situer le prix dans sa plage habituelle (haut ou bas *relatif* à son histoire récente) et à repérer les phases de compression qui précèdent souvent un mouvement ample.

## Histoire

Les bandes ont été mises au point par l'analyste américain **John Bollinger** au début des années 1980. Elles prolongent l'idée plus ancienne des enveloppes placées à un pourcentage fixe autour d'une moyenne, avec une différence décisive : la largeur n'est plus fixée à l'avance, elle **s'adapte à la volatilité** mesurée par l'écart-type.

Bollinger en a détaillé l'usage dans son livre *Bollinger on Bollinger Bands* (2001), où il présente aussi deux indicateurs dérivés : le *%b*, la position du prix entre les bandes, et la *BandWidth*, leur largeur relative. Il y recommande de ne pas utiliser les bandes seules, mais avec des indicateurs d'une autre famille.

## Les bases

Par défaut, **20 bougies et 2 écarts-types** : la médiane est la SMA 20 des clôtures, et les bandes s'en écartent de deux fois l'écart-type de ces mêmes 20 clôtures.

Avec ces réglages, la grande majorité des clôtures reste à l'intérieur des bandes. Un contact signale donc un prix ++relativement++ haut ou bas par rapport à sa propre histoire récente, pas un prix « trop » haut ou « trop » bas dans l'absolu.

#### Trois choses se lisent

1. **La largeur** : son resserrement ou son élargissement dit si la volatilité baisse ou monte.
2. **La position du prix** : près de la bande haute, il est haut pour la période ; près de la basse, il est bas ; autour de la médiane, il est dans sa moyenne.
3. **La médiane** elle-même, qui se lit comme une moyenne mobile : sa pente donne la tendance, et elle sert souvent d'appui lors des replis.

:::note Astuce : sur un autre indicateur
Les bandes se posent aussi sur la série d'un panneau : clic droit sur le RSI, le volume ou un autre indicateur, puis « Ajouter un indicateur sur… ».

- **Bollinger(20, 2) sur le RSI** montre quand l'élan sort de sa plage habituelle ;
- **sur le volume**, elles repèrent les séances anormalement actives.

Mêmes réglages, mêmes trois lignes et même fond qu'en prix ; la valeur suivie par les alertes est la médiane.
:::

## Ce qu'il faut rechercher

### Le squeeze

:::side
Un resserrement marqué des bandes, le *squeeze*, signale une **compression de la volatilité**.

Ces phases calmes ne durent pas : elles précèdent fréquemment une sortie vive, que l'écartement brutal des bandes accompagne.

[Le squeeze ne dit pas dans quel sens]{.warn} : c'est la première clôture franche hors des bandes, ou un autre indicateur, qui tranche.

[[illustration:example-bollinger-squeeze|Tendance baissière : les bandes se resserrent pendant chaque consolidation, puis s'écartent quand la baisse reprend.]]
:::

### Le prix qui longe une bande

:::side left
En tendance forte, le prix peut **longer la bande haute pendant des dizaines de bougies**, la touchant ou la dépassant à répétition sans se retourner. Chaque contact est alors [un signe de force]{.up}, pas un signal de vente.

La tendance reste intacte tant que les replis s'arrêtent vers la médiane. Un repli qui traverse la médiane et file jusqu'à la bande opposée signale [un changement de régime]{.warn}.

En baisse, le prix longe symétriquement la bande basse.

[[illustration:example-bollinger-uptrend|Tendance haussière : le prix longe la bande haute pendant les phases de hausse, et les replis s'arrêtent vers la médiane.]]
:::

### Le retour vers la médiane en range

:::side
Sans tendance, la médiane ondule sans direction et le prix va d'une bande à l'autre : un contact de la bande haute est suivi d'un retour vers la médiane, puis souvent vers la bande basse.

C'est **le seul contexte** où vendre la bande haute et acheter la bande basse a un sens, et il faut savoir s'arrêter dès que les bandes se mettent à s'écarter.

[[illustration:example-bollinger-range|Range : le prix touche alternativement les deux bandes et revient à chaque fois vers la médiane.]]
:::

### Les doubles creux et doubles sommets

:::columns
:::up Double creux (W)
Un premier creux **perce la bande basse**, puis un second creux au même niveau de prix, voire plus bas, **reste à l'intérieur des bandes** : la pression vendeuse faiblit, même si le prix ne le montre pas encore.
:::
|||
:::down Double sommet (M)
La figure symétrique, au sommet : le premier sommet perce la bande haute, le second reste à l'intérieur. Elle signale un essoufflement de la hausse.
:::
:::

Ces lectures, que John Bollinger décrit en W et en M, gagnent à être confirmées par un oscillateur comme le RSI.

## Résumé

:::note
Les bandes de Bollinger résument d'un coup d'œil la **tendance** (la médiane), la **volatilité** (la largeur) et la **position relative du prix** (sa place entre les bandes).
:::

Elles se lisent différemment selon le contexte :

- **en tendance**, un prix qui longe une bande confirme le mouvement ;
- **en range**, les bandes servent de bornes ;
- **dans tous les cas**, un squeeze annonce un réveil de la volatilité.

Elles se complètent d'un oscillateur d'élan (RSI, MACD) pour juger de la force d'un mouvement, de l'ATR pour la volatilité en valeur absolue, et du Choppiness Index pour savoir si le marché est directionnel.

## Ce qu'elles ne disent pas

:::warn L'erreur classique
Traiter un contact de la bande haute comme un signal de vente. En tendance forte, le contact indique un mouvement **statistiquement extrême**, pas un retournement.
:::

Le squeeze annonce un mouvement sans en donner **ni le sens ni le moment**.

Et l'écart-type suppose des prix sagement répartis autour de leur moyenne : les marchés produisent plus d'extrêmes que ce modèle, si bien que les sorties de bandes sont plus fréquentes que la statistique ne le laisserait croire.`,

  donchian: `**Les canaux de Donchian encadrent le prix entre le plus haut et le plus bas des N dernières bougies.**

Trois lignes :

- la **bande supérieure**, le plus haut atteint sur la fenêtre ;
- la **bande inférieure**, le plus bas ;
- la **base**, à mi-chemin entre les deux.

C'est un indicateur à bandes, comme les bandes de Bollinger, mais bâti sur **les extrêmes du prix** plutôt que sur un écart-type. Il sert à mesurer la volatilité (la largeur du canal) et surtout à **repérer les cassures** : un prix qui touche la bande supérieure inscrit un nouveau plus haut sur la période, un prix qui touche la bande inférieure un nouveau plus bas.

## Histoire

L'indicateur porte le nom de **Richard Donchian** (1905-1993), gérant américain de fonds sur les matières premières, souvent présenté comme le père du suivi de tendance.

Dès les années 1950, il formalise des règles d'achat et de vente entièrement mécaniques, fondées sur la cassure des plus hauts et des plus bas récents. La plus connue, la règle des « quatre semaines », achète la cassure du plus haut des 20 dernières séances et vend celle du plus bas.

Ces règles ont nourri des générations de systèmes, dont celui des *Turtle Traders* de Richard Dennis dans les années 1980 : entrée sur la cassure du canal de 20 jours (ou de 55 jours), sortie sur celle d'un canal plus court.

## Les bases

On choisit un nombre de bougies, **20** par défaut. La bande supérieure est le plus haut atteint sur cette fenêtre, la bande inférieure le plus bas (les mèches comptent, pas seulement les clôtures), et la base la moyenne des deux.

:::note Des bandes en escalier
Une bande ne bouge que lorsqu'un nouvel extrême entre dans la fenêtre, ou lorsque l'ancien en sort. **Un palier horizontal veut dire que le record de la période tient toujours.**
:::

La **largeur du canal mesure la volatilité** : il s'élargit quand le prix a beaucoup varié sur la période, il se resserre quand le marché se calme.

Quand le prix atteint une bande, il est en surachat (bande haute) ou en survente (bande basse) au sens de Donchian. Deux suites sont possibles :

1. la cassure **confirme la tendance**, et le prix poursuit nettement dans la même direction ;
2. la tendance est déjà installée, et la cassure annonce un **léger repli** avant que le mouvement ne reprenne.

## Ce qu'il faut rechercher

### Confirmation d'une tendance haussière

:::side
Dans une tendance haussière nette, le prix revient régulièrement toucher la bande supérieure. Chaque contact est un nouveau plus haut sur la période : [un signe de force]{.up}, pas d'excès.

Plus ces contacts sont fréquents, plus la tendance se renforce. La base et la bande inférieure montent en escalier sous les cours.

[[illustration:example-donchian-uptrend|Tendance haussière : le prix touche la bande supérieure à répétition, la base et la bande inférieure montent en escalier sous les cours.]]
:::

### Confirmation d'une tendance baissière

:::side left
Le cas symétrique : dans une baisse installée, le prix vient s'appuyer à plusieurs reprises sur la bande inférieure.

Chaque contact est un nouveau plus bas sur la période, et leur répétition traduit [une tendance baissière qui se renforce]{.down}.

[[illustration:example-donchian-downtrend|Tendance baissière : le prix revient sans cesse sur la bande inférieure, les bandes descendent en escalier.]]
:::

### Surachat et survente de court terme

Une tendance respire. Les excès de sens contraire sont souvent temporaires :

:::columns
#### Pendant une hausse
Un repli vers la base, voire un bref contact de la bande inférieure, est une **survente de court terme**. Elle ne remet pas la tendance en cause tant que la bande inférieure et la base continuent de monter.
|||
#### Pendant une baisse
Un rebond jusqu'à la base ou la bande supérieure est un **surachat temporaire** : la baisse reprend souvent ensuite.
:::

### Range et resserrement

:::side
Sans tendance, les bandes deviennent horizontales et le prix touche alternativement l'une puis l'autre : [les cassures échouent]{.warn} et reviennent dans le canal.

Un canal qui se resserre sur la durée signale une volatilité qui baisse ; c'est la sortie d'un tel canal étroit que guettent les systèmes de cassure.

[[illustration:example-donchian-range|Range : bandes horizontales, le prix va d'une bande à l'autre sans cassure durable.]]
:::

## Résumé

:::note
Les canaux de Donchian mesurent la volatilité et situent le prix entre ses extrêmes récents. Ils fonctionnent surtout **dans une tendance clairement établie** : en hausse, des contacts fréquents de la bande supérieure renforcent la tendance ; en baisse, ceux de la bande inférieure font de même.
:::

À l'inverse, une survente pendant une hausse, ou un surachat pendant une baisse, est souvent temporaire.

Identifier correctement la tendance de fond est donc la clé. Les canaux se complètent bien d'outils qui la qualifient : lignes de tendance, **ADX** (+DI / −DI) ou une **moyenne mobile longue**.

## Ce qu'ils ne disent pas

Une bande touchée est un fait passé : le canal ne fait que constater un nouvel extrême, **il ne prévoit pas la suite**.

- En range, [les fausses cassures sont la règle]{.warn} plutôt que l'exception.
- L'indicateur ignore le volume : une cassure sur faibles échanges pèse moins qu'il n'y paraît.

## Réglages

Le **décalage** (0 par défaut) déplace les canaux vers la droite ou vers la gauche. Avec un décalage de 1, chaque bougie est comparée au canal de la veille : une clôture au-dessus de la bande supérieure est alors une vraie cassure du plus haut précédent.`,

  rsi: `**Le RSI (*Relative Strength Index*, indice de force relative) est un oscillateur qui compare l'ampleur des hausses récentes à celle des baisses, sur une échelle bornée de 0 à 100.**

Il mesure la vitesse et la force des variations de prix, autrement dit l'*élan* du marché. Il s'affiche dans son propre panneau : son échelle n'a rien à voir avec celle des cours.

:::warn Un piège de lecture
Un RSI à 70 signifie que les hausses ont largement dominé les baisses sur la fenêtre, ++pas++ que le prix est « trop haut » dans l'absolu.
:::

Il sert à :

- repérer les **excès** (surachat, survente) ;
- détecter les **essoufflements**, grâce aux divergences ;
- qualifier le **biais** du marché autour de sa ligne médiane de 50.

## Histoire

Le RSI a été créé par l'ingénieur américain **J. Welles Wilder Jr.** et publié en 1978 dans son livre *New Concepts in Technical Trading Systems*, le même ouvrage qui a introduit l'ATR, le Parabolic SAR et le système directionnel (ADX). Wilder y proposait la période de **14** et les seuils de **70** et **30**, toujours utilisés par défaut.

Malgré son nom, il ne compare pas un titre au marché, comme la « force relative » au sens classique : il compare un titre **à lui-même**.

Des praticiens ultérieurs, notamment Andrew Cardwell et Constance Brown, ont montré que sa plage de fluctuation se déplace selon la tendance, ce qui a beaucoup enrichi sa lecture.

## Les bases

À chaque bougie, la variation de clôture est classée en gain ou en perte. Gains et pertes sont lissés séparément sur la période (**14** par défaut), avec la méthode de lissage propre à Wilder, puis comparés :

- quand les gains dominent, le RSI [monte vers 100]{.up} ;
- quand les pertes dominent, il [descend vers 0]{.down} ;
- quand ils s'équilibrent, il se tient [autour de 50]{.muted}.

#### Les repères

:::columns
:::up Au-dessus de 70 : surachat
Les hausses ont nettement dominé.
:::
|||
:::down Sous 30 : survente
Les baisses ont nettement dominé.
:::
:::

La ligne **50**, la médiane, sépare biais haussier et biais baissier.

:::note Ces seuils se lisent selon le contexte
Dans une tendance haussière solide, le RSI évolue plutôt **entre 40 et 80** et peut rester au-dessus de 70 pendant des semaines ; dans une tendance baissière, plutôt **entre 20 et 60**. Vendre au premier franchissement de 70 dans une hausse revient souvent à sortir au début du mouvement.
:::

La période règle la sensibilité : plus courte, le RSI devient nerveux et touche souvent les extrêmes ; plus longue, il se lisse et ne les atteint presque plus.

## Ce qu'il faut rechercher

### Surachat et survente en range

:::side
Dans un marché sans tendance, le RSI va et vient entre ses deux seuils : les passages au-dessus de 70 accompagnent les hauts du range, les passages sous 30 les bas.

Le signal classique n'est pas l'entrée dans la zone mais la **sortie** : un RSI qui repasse sous 70, ou au-dessus de 30, indique que l'excès se résorbe.

[[illustration:example-rsi-range|Range : le RSI oscille d'un seuil à l'autre au rythme des hauts et des bas du prix.]]
:::

### Une plage de tendance

:::side left
En tendance haussière, le RSI se maintient **au-dessus de 40 à 50** et visite souvent la zone de surachat ; ses replis s'arrêtent avant 30. L'inverse en tendance baissière.

[Premier signe de changement de régime]{.warn} : un RSI qui ne parvient plus à tenir sa plage habituelle, qui tombe sous 40 en pleine hausse par exemple.

[[illustration:example-rsi-uptrend|Tendance haussière : le RSI ne descend jamais sous 50 et passe souvent au-dessus de 70.]]
:::

### Les divergences

:::columns
:::down Divergence baissière
Le prix inscrit un **nouveau plus haut**, le RSI un **sommet plus bas** : l'élan s'essouffle, avant que le prix ne se retourne.
:::
|||
:::up Divergence haussière
Le prix inscrit un **nouveau plus bas**, le RSI un **creux plus haut** : la figure symétrique.
:::
:::

:::side
Une divergence n'est ++pas un signal d'entrée à elle seule++ : elle peut se répéter plusieurs fois avant le retournement, et se confirme par une cassure dans la structure du prix (un creux précédent enfoncé, une ligne de tendance rompue).

L'option « Divergences » des paramètres les trace d'elle-même, entre deux pivots du RSI, dans le panneau et sur les prix.

[[illustration:example-rsi-divergence|Retournement : le prix monte jusqu'au sommet par des plus hauts successifs, tandis que les sommets du RSI baissent ; la chute suit.]]
:::

### Le franchissement de 50

Un RSI qui repasse **au-dessus de 50** indique que les hausses dominent de nouveau sur la période ; **en dessous**, que les baisses ont repris la main.

Plus lent que les seuils, ce repère sert de **filtre de tendance** : on privilégie les achats tant que le RSI tient au-dessus de 50. La ligne médiane s'affiche depuis l'onglet Style.

## Résumé

:::note
Le RSI mesure l'**élan** sur une échelle fixe de 0 à 100. Ses seuils de 70 et 30 signalent des excès, à lire selon le contexte : **signal de retournement en range, signe de force en tendance**.
:::

Ses divergences avec le prix et sa position face à 50 sont souvent plus instructives que les seuils bruts. Il se complète :

- d'un outil de **tendance** : moyennes mobiles, ADX ;
- du **Choppiness Index**, pour savoir si le marché est en range ;
- du **MACD**, pour une autre lecture de l'élan.

La variante « RSI : zones de survente et de surachat » adapte les seuils au comportement propre du titre.

## Ce qu'il ne dit pas

Un extrême n'est pas une échéance : le RSI dit qu'un mouvement est **inhabituel**, jamais qu'il va s'arrêter, ni quand.

- Il ne mesure ni l'ampleur du mouvement en prix, ni les volumes.
- Ses seuils sont les mêmes pour tous les titres, alors que certains vivent en permanence près des extrêmes et que d'autres n'y vont presque jamais.`,

  rsiZones: `**Cet indicateur est un RSI qui garde la mémoire de ses propres extrêmes.**

En plus de la courbe du RSI et de ses deux seuils, il trace quatre lignes horizontales, relevées sur les **30 derniers passages** en zone :

:::columns
:::down En surachat
- la **moyenne** des pics atteints ;
- le **plus haut** de ces pics.
:::
|||
:::up En survente
- la **moyenne** des creux atteints ;
- le **plus bas** de ces creux.
:::
:::

Les mêmes lignes s'ajoutent au RSI classique en cochant « Lignes de surachat et de survente calculées ».

:::note La question qu'il pose
*Sur ce titre, et ces derniers temps, jusqu'où va habituellement un excès ?* Un RSI à 25 n'a pas le même sens sur une valeur qui descend rarement sous 30 que sur une valeur qui touche régulièrement 15.
:::

## Histoire

Le RSI a été publié par **J. Welles Wilder** en 1978, dans *New Concepts in Technical Trading Systems*, avec les seuils de **70 et 30**.

Ces seuils sont fixes et identiques pour tous les marchés. Très tôt, les praticiens ont cherché à les adapter au comportement propre de chaque titre : seuils 80 / 20 pour les valeurs nerveuses, seuils dynamiques…

Cet indicateur suit cette idée : il **mesure les excès réels de l'instrument** plutôt que de lui appliquer une norme.

## Les bases

Le calcul du RSI est inchangé : lissage de Wilder sur N clôtures, **14** par défaut. Ensuite :

1. chaque **passage au-dessus du seuil de surachat** (70 par défaut, bougies consécutives) donne un **pic** : le plus haut du RSI pendant ce passage ;
2. chaque **passage sous le seuil de survente** (30 par défaut) donne un **creux** : le plus bas pendant ce passage ;
3. sur les 30 derniers pics, la **moyenne** et le **plus haut** deviennent deux lignes ; sur les 30 derniers creux, la **moyenne** et le **plus bas**, deux autres. Leur valeur est écrite à droite du panneau.

Compter des pics plutôt que des bougies évite qu'un long passage en zone pèse plus qu'un bref : **chaque excès compte une fois, à sa hauteur**.

Les lignes sont relevées jusqu'à la dernière bougie de l'historique (ou jusqu'à la coupure du replay) : elles ne bougent pas quand on fait défiler le graphique. Une zone où le RSI n'est jamais entré n'a pas de ligne ; un passage encore en cours compte avec son pic du moment.

## Ce qu'il faut rechercher

### Un excès « normal » ou inhabituel

:::side
Un RSI qui atteint la ligne de **moyenne** de sa zone est dans un excès ordinaire pour ce titre.

Un RSI qui dépasse la ligne d'**extrême** dépasse tous ses derniers pics : [un excès rare]{.warn}, qui mérite l'attention. Essoufflement possible, ou au contraire début d'un mouvement d'une autre ampleur.

[[illustration:example-rsiZones-range|Range : le RSI oscille entre ses zones, les lignes de moyenne marquent l'excès habituel du titre.]]
:::

### Des zones asymétriques

:::side left
Comparez les deux zones. Dans une tendance haussière, le RSI passe souvent en surachat et rarement en survente : la ligne de surachat est haute et fournie, celle de survente absente ou proche de 30.

L'asymétrie des lignes **résume le biais du marché** sur la période.

[[illustration:example-rsiZones-uptrend|Tendance haussière : passages fréquents en surachat, peu ou pas de survente.]]
:::

### Des seuils sur mesure

Les lignes de moyenne font de bons seuils personnalisés : un signal « RSI sous sa survente moyenne » s'adapte au titre, là où « RSI sous 30 » ne s'adapte à rien.

Elles se règlent comme des niveaux à part entière (couleur, style, opacité) pour rester lisibles sans écraser la courbe.

## Résumé

:::note
Le RSI à zones replace chaque excès dans l'histoire récente du titre : **la moyenne dit ce qui est habituel, l'extrême ce qui est exceptionnel**, pour la survente comme pour le surachat.
:::

Plus le nombre de pics pris en compte est grand, plus ces repères sont stables ; plus il est petit, plus ils collent au régime de marché du moment.

## Ce qu'il ne dit pas

Un extrême passé n'est **ni un plancher ni un plafond** : le RSI peut toujours aller plus loin.

:::warn Comme pour le RSI
Un excès n'est pas une échéance : il dit qu'un mouvement est inhabituel, jamais qu'il va s'arrêter.
:::`,

  chop: `**Le Choppiness Index (CHOP) mesure si le marché avance ou tourne en rond**, sur une échelle d'environ 0 à 100.

Il ne dit rien du **sens** du mouvement : il en mesure la *nature*. Il occupe son propre panneau.

:::columns
:::note Valeur basse : le marché avance
Un marché **directionnel**, qui avance franchement, à la hausse comme à la baisse.
:::
|||
:::warn Valeur élevée : il tourne en rond
Un marché **agité**, sans direction, qui fait des allers-retours.
:::
:::

Il sert surtout de **filtre** : choisir entre une méthode de suivi de tendance et une méthode de range, et écarter les faux signaux des outils de tendance quand le marché hésite.

## Histoire

Le Choppiness Index est attribué au trader australien de matières premières **E. W. Dreiss**, qui s'est inspiré de la théorie du chaos et de la géométrie fractale.

L'indice compare la longueur du chemin parcouru par le prix à l'étendue qu'il a réellement couverte, une idée proche de la *dimension fractale* d'une courbe : une ligne droite est « simple », une ligne qui zigzague remplit davantage l'espace.

Ses seuils usuels, **61,8** et **38,2**, sont empruntés aux rapports de Fibonacci, très présents en analyse technique.

## Les bases

Sur la fenêtre (**14 bougies** par défaut), l'indicateur fait deux mesures :

:::columns
#### Le chemin
La somme des amplitudes de chaque bougie, gaps compris : la distance parcourue **bougie après bougie**.
|||
#### L'étendue
L'écart entre le plus haut et le plus bas de **toute la fenêtre** : le terrain réellement couvert.
:::

Il compare ensuite les deux sur une échelle logarithmique, ramenée à 0-100.

:::note L'intuition
Si le prix a parcouru beaucoup de chemin bougie après bougie mais termine dans le même couloir qu'au départ, c'est qu'il a fait des allers-retours : **la valeur monte**. En ligne droite, chemin et étendue se rapprochent : **elle descend**.
:::

#### Les repères

- au-dessus d'environ [**61,8**]{.warn} : marché indécis, en consolidation ou en range ;
- en dessous d'environ [**38,2**]{.accent} : marché directionnel, en tendance ;
- entre les deux : [zone de transition, sans verdict net]{.muted}.

Les valeurs extrêmes ne durent pas : après une tendance très nette (CHOP très bas), le marché finit par se reposer ; après une longue consolidation (CHOP très haut), une tendance finit par repartir.

## Ce qu'il faut rechercher

### Une tendance en cours

:::side
Un CHOP qui descend **sous 38,2** confirme que le marché avance.

C'est le contexte où les outils de suivi de tendance (moyennes mobiles, cassures, stops suiveurs) fonctionnent le mieux.

Plus il descend, plus le mouvement est rectiligne, et plus il est étiré.

[[illustration:example-chop-uptrend|Hausse par paliers : le CHOP plonge sous 38,2 pendant chaque jambe de hausse et remonte au-dessus de 61,8 pendant les consolidations.]]
:::

### Une consolidation

Un CHOP qui monte **au-dessus de 61,8** signale un marché qui hésite : les croisements de moyennes et les cassures y échouent souvent.

:::warn Que faire
Alléger les positions de tendance, ou passer à des méthodes de range : oscillateurs, achat près du plancher et vente près du plafond.
:::

### La sortie de consolidation

:::side
Le signal le plus utile est la **baisse du CHOP depuis des niveaux élevés** : après une période d'hésitation, un indice qui redescend franchement signale qu'une direction se dégage.

Il ne dit ++pas laquelle++ : c'est le prix, ou un indicateur de direction, qui la donne.

[[illustration:example-chop-reversal|Retournement : la pause qui précède le sommet fait monter le CHOP au-dessus de 61,8 ; pendant la chute qui suit, il reste sous 30.]]
:::

### Un filtre pour une autre méthode

Le CHOP s'utilise rarement seul. Couplé à un signal de tendance, il sert de garde-fou :

- on ne prend un **croisement de moyennes** que si le CHOP est **sous** un seuil ;
- on ne prend le signal d'un **oscillateur de range** que s'il est **au-dessus**.

## Résumé

:::note
Le Choppiness Index répond à une question préalable à toute décision : **le marché est-il en tendance ou en range ?** Bas, il valide les méthodes de tendance ; haut, il les met en garde.
:::

Il ne donne jamais de direction. Il se complète donc :

- d'un indicateur qui en donne une : moyennes mobiles, MACD, ADX avec ses +DI et −DI ;
- en range, d'un oscillateur comme le RSI.

La « Détection de range (précoce) » de cette bibliothèque s'appuie d'ailleurs sur lui.

## Ce qu'il ne dit pas

**Rien du sens du mouvement**, seulement de sa nature.

- **Descriptif, pas prédictif** : il constate un régime déjà installé et met du temps à acter son changement.
- **Des seuils conventionnels** : 61,8 et 38,2 ne sont pas des lois ; selon l'instrument et l'unité de temps, d'autres niveaux séparent parfois mieux les régimes.
- **Très dépendant de la période** : une oscillation lente et ample peut paraître directionnelle sur 14 bougies, alors qu'elle forme un range sur un horizon plus long.`,

  macd: `**Le MACD (*Moving Average Convergence Divergence*) mesure l'écart entre deux moyennes mobiles exponentielles du prix, une rapide et une lente, pour suivre à la fois la tendance et son élan.**

Il se lit sur trois éléments, tracés dans son propre panneau :

1. **la ligne MACD**, la différence entre l'EMA rapide et l'EMA lente des clôtures (**12 et 26** bougies par défaut) ;
2. **la ligne de signal**, une EMA de la ligne MACD elle-même (**9** bougies), qui la lisse pour servir de référence ;
3. **l'histogramme**, l'écart entre les deux, qui rend visible d'un coup d'œil l'accélération ou le ralentissement du mouvement.

:::columns
#### Un indicateur de tendance
Le **signe** de la ligne MACD dit laquelle des deux moyennes est au-dessus de l'autre.
|||
#### Un indicateur d'élan
Sa **pente** et l'histogramme disent si l'écart se creuse ou se résorbe.
:::

## Histoire

Le MACD a été créé à la fin des années 1970 par **Gerald Appel**, gérant de fonds et auteur américain. Ses réglages de 12, 26 et 9 périodes sont devenus le standard universel.

L'histogramme a été ajouté en 1986 par **Thomas Aspray**, pour anticiper les croisements entre la ligne MACD et sa ligne de signal.

Appel a présenté l'ensemble de sa méthode dans *Technical Analysis: Power Tools for Active Investors* (2005). Le nom résume le principe : les deux moyennes *convergent* quand la tendance ralentit et *divergent* quand elle accélère.

## Les bases

:::columns
:::up Ligne MACD positive
L'EMA rapide est au-dessus de la lente : les prix récents dépassent les prix plus anciens, la tendance est haussière.
:::
|||
:::down Ligne MACD négative
L'EMA rapide est sous la lente : la tendance est baissière.
:::
:::

Elle passe par zéro exactement quand les deux moyennes se croisent. Plus elle s'éloigne de zéro, plus les moyennes s'écartent : **la tendance accélère**. Quand elle revient vers zéro, elles se rapprochent : **la tendance ralentit**.

La ligne de signal suit la ligne MACD avec un temps de retard. L'histogramme mesure l'écart entre les deux :

- des barres qui **grandissent** montrent un élan qui s'accentue ;
- des barres qui **raccourcissent** un élan qui faiblit, souvent avant que la ligne MACD elle-même ne se retourne.

Une barre prend [la couleur de hausse]{.up} quand la ligne MACD est au-dessus de son signal, [la couleur de baisse]{.down} sinon.

:::warn Pas de bornes
Le MACD s'exprime **dans l'unité du prix**. Ses valeurs ne se comparent ni d'un titre à l'autre, ni même entre deux époques très différentes d'un même titre.
:::

## Ce qu'il faut rechercher

### Le croisement avec la ligne de signal

:::columns
:::up MACD au-dessus du signal
L'histogramme passe de négatif à positif : reprise de l'élan haussier.
:::
|||
:::down MACD sous le signal
L'histogramme passe de positif à négatif : reprise de l'élan baissier.
:::
:::

C'est le signal le plus fréquent et le plus rapide du MACD, donc aussi [le plus exposé aux faux départs]{.warn}.

### Le franchissement de la ligne zéro

La ligne MACD qui passe au-dessus de zéro signifie que l'EMA rapide a croisé la lente par le haut : **la tendance de fond a changé**. Le passage sous zéro se lit symétriquement.

C'est un signal plus lourd et plus tardif que le croisement avec le signal, souvent utilisé pour le confirmer.

### Les divergences

:::side
Le prix inscrit un nouveau plus haut, mais la ligne MACD fait un sommet plus bas : l'écart entre les moyennes se réduit, l'élan s'essouffle. C'est une [divergence baissière]{.down}, à lire comme celles du *RSI* ; la [divergence haussière]{.up} est symétrique.

Elle prévient souvent plusieurs bougies avant le croisement des lignes, et ne vaut signal qu'une fois **confirmée par le prix**. L'option « Divergences » des paramètres les trace d'elle-même, dans le panneau et sur les prix.

[[illustration:example-macd-reversal|Retournement : le MACD fait un sommet plus bas alors que le prix monte encore, passe sous son signal, puis sous zéro pendant la chute.]]
:::

### Les faux signaux en range

:::side left
Sans tendance, le MACD oscille autour de zéro et croise son signal à chaque vague : chaque croisement arrive alors que le mouvement est déjà bien avancé, et le croisement inverse suit peu après.

Une ligne MACD collée à zéro et un histogramme minuscule décrivent un marché sans élan, où [mieux vaut ignorer ses croisements]{.warn}.

[[illustration:example-macd-range|Range : la ligne MACD croise son signal et la ligne zéro à chaque vague, toujours avec retard.]]
:::

## Résumé

:::note
Le MACD condense en un panneau **la tendance** (le signe de la ligne MACD), **l'élan** (sa pente et l'histogramme) et **des signaux de changement** (croisements avec le signal et avec zéro, divergences). Très utile en tendance, il est trompeur en range.
:::

Il se complète :

- d'un **filtre de régime** (Choppiness Index, ADX) ;
- d'un **oscillateur borné** comme le RSI pour juger des excès ;
- des **moyennes mobiles** sur le prix, dont il n'est qu'une autre lecture.

## Ce qu'il ne dit pas

C'est un indicateur de **suivi**, donc en retard par construction : bâti sur des moyennes, il confirme les retournements plus qu'il ne les annonce, et il est particulièrement sujet aux faux croisements dans un marché sans direction.

- N'étant pas borné, il ne définit **pas de niveaux de surachat ou de survente** valables partout.
- Un histogramme qui rétrécit annonce un **ralentissement**, pas forcément un retournement.`,

  zigzag: `**Le Zig Zag réduit la courbe des prix à ses sommets et ses creux significatifs**, reliés par une ligne brisée.

Tout mouvement plus petit qu'un seuil de déviation, exprimé en pourcentage, est ignoré : il ne reste que les oscillations qui comptent.

Ce n'est pas un indicateur de signal mais un **outil de lecture de la structure du marché**. Il montre :

- la succession des sommets et des creux ;
- l'ampleur de chaque jambe de hausse ou de baisse ;
- le moment où cette succession change de nature, c'est-à-dire où une tendance se dégrade.

## Histoire

L'idée de filtrer les petites oscillations est ancienne : elle est au cœur de la **théorie de Dow**, formulée à la fin du XIXᵉ siècle, qui définit une tendance haussière par des sommets et des creux de plus en plus hauts, et une tendance baissière par l'inverse.

On rattache souvent la forme moderne de l'indicateur aux travaux d'**Arthur A. Merrill** sur les *vagues filtrées* (*Filtered Waves*, 1977), qui étudiait les mouvements de marché dépassant un pourcentage minimal.

Le Zig Zag est depuis devenu un outil de base des logiciels d'analyse, utilisé pour compter les vagues d'Elliott, ancrer des retracements de Fibonacci ou repérer des figures chartistes.

## Les bases

On choisit un seuil de déviation, **5 %** par défaut. Le calcul suit le prix et garde en mémoire l'extrême en cours : le plus haut atteint depuis le dernier creux, ou le plus bas depuis le dernier sommet.

:::note Comment un pivot est validé
Tant que le prix n'a pas reculé d'au moins le seuil depuis cet extrême, **aucun pivot n'est validé** : l'extrême peut encore être dépassé. Dès que le recul atteint le seuil, l'extrême devient un **pivot confirmé**, et la recherche repart dans l'autre sens.
:::

#### Deux choix d'implémentation à connaître

- le calcul s'appuie sur **les clôtures, pas sur les mèches** : un pic en séance qui n'a pas tenu jusqu'à la clôture ne compte pas ;
- la dernière jambe, encore en formation, **n'est délibérément pas tracée**. La ligne s'arrête toujours au dernier pivot confirmé, ce qui évite qu'un segment déjà dessiné se redessine quand le marché change d'avis.

#### Les étiquettes

Chaque pivot confirmé peut porter une étiquette qui le compare au pivot précédent de même nature :

:::columns
- [**HH**]{.up} (*higher high*) : sommet plus haut que le précédent ;
- [**LH**]{.down} (*lower high*) : sommet plus bas.
|||
- [**HL**]{.up} (*higher low*) : creux plus haut ;
- [**LL**]{.down} (*lower low*) : creux plus bas.
:::

Le tout premier sommet et le tout premier creux n'ont pas d'étiquette : ils n'ont rien à quoi se comparer. La longueur d'un segment donne l'ampleur d'une jambe, sa pente la vitesse du mouvement.

## Ce qu'il faut rechercher

### Une tendance saine

:::columns
:::up Tendance haussière
Une succession de **HH et de HL** : chaque sommet dépasse le précédent, chaque creux reste au-dessus du précédent.
:::
|||
:::down Tendance baissière
Le miroir, avec des **LH et des LL**.
:::
:::

Tant que la séquence se poursuit, la structure de la tendance est intacte, même si certains replis paraissent brutaux bougie par bougie.

Comparer la longueur des jambes affine la lecture : des jambes de hausse qui raccourcissent pendant que les replis s'allongent trahissent [une tendance qui s'essouffle]{.warn} avant même que la séquence ne casse.

### La rupture de structure

Dans une hausse, **le premier LH ou le premier LL** est le signal à guetter : le marché n'arrive plus à dépasser son sommet précédent, ou il casse son dernier creux.

C'est souvent la première trace objective d'un retournement, et **le dernier creux confirmé** devient le niveau dont la cassure le valide. Le raisonnement est symétrique en baisse, avec le premier HL ou HH.

### Un marché sans direction

:::side
En range, les étiquettes alternent sans logique : un HH suivi d'un LL, puis d'un HL, puis d'un LH. Les sommets reviennent à peu près au même niveau, les creux aussi.

Le Zig Zag dessine alors **les bornes du range**, et l'ampleur régulière de ses jambes en donne la hauteur.

[[illustration:example-zigzag-range|Range : sommets et creux reviennent aux mêmes niveaux, les étiquettes alternent sans former de séquence.]]
:::

### La jambe qui n'est pas encore tracée

:::side left
Ce qui manque compte autant que ce qui est dessiné. Quand la ligne s'arrête loin de la dernière bougie, le mouvement en cours n'a pas encore été contredit par un retour d'au moins le seuil : il peut encore s'étendre, et son extrême n'est pas connu.

Un retournement franc, sans rebond suffisant, peut ainsi [rester longtemps sans nouveau pivot]{.warn}.

[[illustration:example-zigzag-reversal|Retournement : la ligne monte jusqu'au sommet confirmé puis s'arrête ; la baisse qui suit n'est pas tracée, aucun rebond de 5 % n'ayant encore validé de creux.]]
:::

## Résumé

:::note
Le Zig Zag ramène le graphique à sa structure : **une suite de sommets et de creux validés par un seuil de déviation**. Il sert à qualifier la tendance (HH et HL, ou LH et LL), à repérer la première rupture de cette séquence et à mesurer l'ampleur des mouvements.
:::

Il se combine naturellement :

- avec les outils qui ont besoin de points d'ancrage : retracements de Fibonacci, supports et résistances, figures chartistes ;
- avec un indicateur de tendance (moyenne mobile, ADX) pour confirmer ce que la structure suggère.

## Ce qu'il ne dit pas

:::warn Rétrospectif par nature
Un pivot ne se connaît qu'après un retour d'au moins le seuil, et la ligne n'atteint jamais la dernière bougie. Il ne fournit donc **aucun signal en temps réel** et ne dit rien de la jambe en cours.
:::

- **Tout dépend du seuil** : le même graphique peut montrer une tendance intacte à 5 % et une rupture à 2 %.
- **Calculé sur les clôtures**, il ignore les mèches, qui marquent parfois les vrais extrêmes d'un mouvement.`,

  atr: `**L'ATR (Average True Range) mesure l'amplitude moyenne des mouvements du prix, gaps compris.**

Il répond à une question simple : *de combien ce titre bouge-t-il, d'ordinaire, en une bougie ?* Il s'affiche dans son propre panneau, en unités de prix.

:::warn Un indicateur de volatilité, pas de tendance
L'ATR ne dit ++jamais++ dans quel sens va le prix, seulement avec quelle ampleur il se déplace.
:::

Il sert surtout au **calibrage** :

- placer un stop hors du bruit habituel ;
- dimensionner une position ;
- juger si un mouvement sort de l'ordinaire.

C'est aussi une brique de nombreux autres outils, dont le Supertrend et le Chandelier Exit.

## Histoire

L'ATR a été présenté par **J. Welles Wilder Jr.** en 1978, dans *New Concepts in Technical Trading Systems*, le même livre que le RSI, le Parabolic SAR et l'ADX.

Wilder travaillait sur les marchés de matières premières, où les écarts d'ouverture et les séances bloquées à la limite de variation autorisée sont fréquents. Une simple amplitude entre plus haut et plus bas y sous-estimait la volatilité réelle : le *range vrai* a été conçu pour la mesurer malgré ces trous.

L'ATR est depuis devenu la mesure de volatilité de référence des praticiens. Les systèmes de suivi de tendance l'utilisent pour fixer la taille des positions et la distance des stops, à l'image de la volatilité « N » des *Turtle Traders* dans les années 1980.

## Les bases

Le calcul part du *range vrai* de chaque bougie, la plus grande de trois valeurs :

1. son amplitude entre plus haut et plus bas ;
2. l'écart entre son plus haut et la clôture précédente ;
3. l'écart entre son plus bas et la clôture précédente.

:::note L'idée clé
Les deux derniers écarts sont ce qui permet de **comptabiliser les gaps d'ouverture**, qu'une simple amplitude haut-bas ignorerait.
:::

Les ranges vrais sont ensuite lissés sur la période (**14 bougies** par défaut) avec la moyenne de Wilder, une moyenne lente qui donne à chaque nouvelle bougie un poids de 1/14.

#### La lecture

- **un ATR qui monte** : des bougies plus amples, un marché plus agité ;
- **un ATR qui baisse** : un marché qui se calme.

Le niveau s'exprime en unités de prix : un ATR de 2 sur un titre à 100 veut dire que le prix parcourt en moyenne 2 unités par bougie, soit 2 %.

## Ce qu'il faut rechercher

### Un stop hors du bruit

Un stop placé à une ou deux fois l'amplitude normale d'une bougie sera touché par le simple bruit du marché.

Le placer à **deux ou trois ATR** du prix d'entrée l'éloigne de ces oscillations ordinaires, et l'adapte automatiquement au titre : plus large sur un titre nerveux, plus serré sur un titre calme. C'est le principe des stops suiveurs construits sur l'ATR, comme le Supertrend ou le Chandelier Exit.

### Une taille de position à risque constant

On divise le montant qu'on accepte de perdre par la distance du stop exprimée en ATR. La taille obtenue **risque le même montant** sur un titre volatil et sur un titre calme : on achète moins d'un titre qui bouge beaucoup, plus d'un titre qui bouge peu.

### Expansion et contraction

La volatilité alterne entre phases calmes et phases agitées.

- Un ATR qui se contracte longuement accompagne souvent une **consolidation**.
- Une sortie de range accompagnée d'une **expansion de l'ATR** est plus crédible qu'une sortie molle.
- Un **pic brutal** de l'ATR après une longue baisse accompagne fréquemment une phase de panique, parfois proche d'un point bas.

### Comparer dans le temps : l'ATR en % du prix

:::side
En unités de prix, l'ATR suit le niveau du cours : un titre qui double voit son ATR doubler [sans être plus agité pour autant]{.warn}.

[[illustration:example-atr-up|Tendance haussière, ATR en unités de prix : il monte avec le cours, alors que les bougies ne sont pas plus agitées en proportion.]]
:::

:::side left
Rapporté au prix (case « En % du prix », onglet Style), il redevient **comparable dans le temps et d'un titre à l'autre**.

[[illustration:example-atr-up-percent|La même série en % du prix : l'ATR reste à peu près plat, entre 1,5 et 2,1 %, sans dérive d'un bout à l'autre.]]
:::

## Résumé

:::note
L'ATR mesure l'**ampleur habituelle** des mouvements d'un titre, gaps compris. C'est un outil de calibrage plutôt que de décision : il dit où placer un stop, quelle taille donner à une position et si un mouvement sort de l'ordinaire.
:::

Il se combine avec un outil qui donne la direction : moyenne mobile, ADX, structure des sommets et des creux. Il sert de base aux stops suiveurs (Supertrend, Chandelier Exit) et à la volatilité attendue.

## Ce qu'il ne dit pas

**Aucune direction.** Il monte dans une chute violente comme dans une envolée, et il baisse dans toute phase de calme, à la hausse comme à la baisse.

- **En unités de prix**, il n'est comparable ni d'un instrument à l'autre, ni sur une longue période, sans être rapporté au cours.
- **Le lissage de Wilder est lent** : un choc isolé, comme un gap de publication de résultats, gonfle l'ATR pendant de nombreuses bougies après coup.`,

  supertrend: `**Le Supertrend est un stop suiveur qui ne recule jamais : une seule ligne qui donne à la fois le sens de la tendance et le niveau où elle serait invalidée.**

:::columns
:::up Ligne sous les bougies
Dans la couleur de hausse : la tendance est **haussière**.
:::
|||
:::down Ligne au-dessus
Dans la couleur de baisse : la tendance est **baissière**.
:::
:::

C'est un indicateur de **suivi de tendance** fondé sur la volatilité. La distance entre la ligne et le prix est un multiple de l'ATR : elle s'élargit quand le marché s'agite et se resserre quand il se calme.

Il sert à rester dans une tendance tant qu'elle tient, à placer un stop qui la suit, et à signaler son retournement.

## Histoire

Le Supertrend est généralement attribué au trader français **Olivier Seban**, qui l'a popularisé auprès des particuliers.

Il repose sur l'*Average True Range* publié par **J. Welles Wilder Jr.** en 1978, et prolonge une idée ancienne des suiveurs de tendance : un stop placé à quelques fois la volatilité du prix, qu'on ne remonte que dans le sens de la position.

Sa lisibilité, une ligne et deux couleurs, en a fait l'un des indicateurs les plus répandus des plateformes de trading.

## Les bases

Pour chaque bougie, on part de son **prix médian** (le milieu entre plus haut et plus bas). On construit deux bandes, l'une au-dessus et l'autre en dessous, à une distance égale au **multiplicateur × ATR** : par défaut, [3 × l'ATR sur 10 bougies]{.accent}.

:::note La règle du cliquet
Tant que la tendance garde le même sens, **la bande active ne peut que se rapprocher du prix**. En tendance haussière, la bande basse monte ou reste à plat ; jamais elle ne redescend.
:::

Il faut une **clôture de l'autre côté** de la bande pour que la tendance bascule : la ligne saute alors de l'autre côté du prix et change de couleur.

#### Trois choses se lisent

Seule la bande active est tracée, si bien que la lecture est immédiate :

1. **la position de la ligne** donne le régime ;
2. **son basculement** est le signal de retournement ;
3. **la distance** entre le prix et la ligne mesure la marge qui reste avant ce basculement.

## Ce qu'il faut rechercher

### Le régime de tendance

:::side
Une ligne qui reste sous les cours, dans la couleur de hausse, et qui **monte en escalier** décrit une tendance haussière installée.

Les replis viennent s'approcher de la ligne sans clôturer en dessous. Tant que c'est le cas, [la tendance est intacte]{.up}, quelle que soit l'ampleur apparente des replis.

[[illustration:example-supertrend-up|Tendance haussière : la ligne reste sous les cours d'un bout à l'autre et monte en escalier, sans aucun basculement.]]
:::

### Le basculement

:::side left
Quand une clôture franchit la ligne, celle-ci passe de l'autre côté et change de couleur : c'est le **signal de retournement**.

Il arrive toujours *après* le sommet ou le creux, puisqu'il faut que le prix ait déjà parcouru plusieurs ATR à contre-sens. Le Supertrend ne cherche pas à acheter au plus bas ni à vendre au plus haut, mais à capter **le corps du mouvement**.

[[illustration:example-supertrend-reversal|Retournement : la ligne suit la hausse sous les cours, puis bascule au-dessus peu après le sommet et accompagne la baisse.]]
:::

### Un stop qui suit la tendance

Comme la ligne ne recule jamais, elle fait un excellent **niveau d'invalidation** : on la garde comme stop, remonté bougie après bougie, tant que la tendance tient.

- une ligne qui reste **plate** signale un marché qui hésite ;
- une ligne qui **monte vite**, une tendance qui accélère.

### Les allers-retours en range

:::side
Sans tendance, le prix traverse la ligne à chaque oscillation et le Supertrend **bascule à répétition**, chaque signal arrivant près de l'extrême opposé.

[Une succession de basculements rapprochés est en soi une information]{.warn} : le marché n'a pas de direction, et les signaux de l'indicateur ne sont alors plus fiables.

[[illustration:example-supertrend-range|Range : la ligne change de côté à chaque oscillation, une suite de faux signaux.]]
:::

## Résumé

:::note
Le Supertrend résume la tendance en une ligne : **sa position donne le sens, son basculement le retournement, son niveau le stop**. Très efficace dans une tendance franche, il perd pied dans un marché sans direction.
:::

Il gagne à être complété :

- par un outil qui mesure l'existence d'une tendance : ADX, Choppiness Index ;
- par une lecture de structure (sommets et creux) ou de volume, pour juger de la qualité d'un basculement.

## Ce qu'il ne dit pas

:::warn La faiblesse de tous les suiveurs
**En marché latéral, il bascule à répétition** et enchaîne les faux signaux.
:::

- **Des basculements tardifs** par construction.
- **Les gaps** : un gap peut faire sauter le prix bien au-delà de la ligne, si bien que la sortie réelle se fait plus loin que le niveau affiché.
- **Pas de mesure de force** : une ligne sous les cours ne dit rien de la vigueur de la hausse.`,

  parabolicSar: `**Le Parabolic SAR est un stop suiveur qui se rapproche du prix de plus en plus vite à mesure que la tendance dure.**

Il se présente comme une série de points : [sous les bougies]{.up} tant que la tendance est haussière, [au-dessus]{.down} dès qu'elle devient baissière.

:::note Stop And Reverse
SAR signifie « stop et retournement » : chaque point est le niveau de sortie de la position en cours. Quand le prix l'atteint, l'indicateur sort et **se retourne dans l'autre sens du même geste**.
:::

C'est avant tout un outil de **sortie et de gestion du stop**, bien plus que d'entrée, conçu pour les marchés en tendance.

## Histoire

Le Parabolic SAR a été présenté par **J. Welles Wilder Jr.** en 1978, dans *New Concepts in Technical Trading Systems*, le livre qui a aussi introduit le RSI, l'ATR et l'ADX.

Wilder y cherchait un stop qui tienne compte non seulement du prix mais aussi du **temps** : plus une position est ancienne et plus la tendance a progressé, plus le stop doit se rapprocher.

Les réglages qu'il proposait, **un pas de 0,02 et un plafond de 0,20**, sont restés les valeurs de référence.

## Les bases

À chaque bougie, le point avance d'une fraction de la distance qui le sépare de l'**extrême de la tendance** : le plus haut atteint en hausse, le plus bas en baisse.

Cette fraction, le **facteur d'accélération**, part du pas (0,02) et augmente d'un pas à chaque nouvel extrême, jusqu'au plafond (0,2).

:::note D'où vient la parabole
Au début d'une tendance, les points avancent lentement et laissent de la marge. **Plus la tendance dure et inscrit de nouveaux records, plus le stop se resserre vite.**
:::

Le point ne peut toutefois jamais entrer dans la plage des deux bougies précédentes.

#### Le retournement

Quand le prix touche les points, la série **bascule de l'autre côté** :

- le nouveau point repart de l'extrême de la tendance précédente ;
- le facteur d'accélération revient au pas.

Les points sous la clôture prennent la couleur de hausse, ceux au-dessus la couleur de baisse.

## Ce qu'il faut rechercher

### Une tendance qui accélère

En tendance haussière, les points montent sous les bougies et s'en rapprochent de plus en plus vite. Tant que le prix ne les touche pas, la tendance est en place et **le dernier point sert de stop**.

Un écart qui se réduit rapidement entre les points et le prix signale [une tendance qui a vieilli]{.warn} : le moindre repli suffira à déclencher la sortie.

### Le retournement

:::side
Le basculement des points de l'autre côté du prix est le signal du SAR.

Après une tendance longue, il arrive **peu après l'extrême**, car le stop s'est beaucoup resserré. Il marque alors souvent la fin du mouvement et l'entrée dans une phase de correction ou de retournement.

[[illustration:example-parabolicSar-reversal|Retournement : les points accompagnent la hausse sous les bougies, à deux brèves inversions près, puis passent au-dessus peu après le sommet et y restent pendant toute la baisse.]]
:::

### Les retournements à répétition

:::side left
Sans tendance, chaque oscillation suffit à toucher les points, et le SAR se retourne sans cesse, souvent près de l'extrême opposé de l'oscillation.

C'est le cas où il est [franchement contre-productif]{.warn} : une suite de basculements rapprochés dit avant tout que le marché n'a pas de direction.

[[illustration:example-parabolicSar-range|Range : les points changent de côté à chaque oscillation, chaque signal arrivant près de l'extrême opposé.]]
:::

### Un filtre de tendance

Parce qu'il est toujours « en position », le SAR gagne à être combiné avec un outil qui dit s'il existe une tendance :

- ne retenir ses signaux que dans le sens d'une **moyenne mobile longue** ;
- ou seulement quand l'**ADX** indique une tendance marquée.

Il sert alors de stop suiveur, et non de générateur de signaux.

## Résumé

:::note
Le Parabolic SAR est un stop suiveur qui **accélère avec la tendance** : il laisse de la marge au début d'un mouvement, se resserre à mesure que celui-ci s'étend, puis se retourne quand le prix le touche.
:::

Il excelle dans les tendances franches et perd pied dans les marchés sans direction. On le complète :

- d'un filtre de tendance : ADX, moyenne mobile longue ;
- d'autres outils pour les entrées.

Un Supertrend ou un Chandelier Exit offrent une alternative plus lente, fondée sur la volatilité.

## Ce qu'il ne dit pas

:::warn Conçu pour la tendance
Il devient franchement **contre-productif en range**, où il se retourne à chaque oscillation.
:::

- **Toujours dans le marché**, à l'achat ou à la vente : il ne sait pas dire « pas de tendance ».
- **Un resserrement lié au temps et aux records**, pas à la volatilité : dans une tendance lente mais régulière, il peut sortir sur un repli tout à fait ordinaire.`,

  gaps: `**Un gap est un vide de prix entre deux bougies consécutives : une zone où aucun échange n'a eu lieu.**

Ici, deux bougies forment un gap quand elles ne se chevauchent **à aucun niveau de prix**. La détection ne compare pas une clôture à l'ouverture suivante, mais les plages complètes des deux bougies :

:::columns
:::up Gap haussier
Le plus bas d'une bougie reste **au-dessus du plus haut** de la précédente.
:::
|||
:::down Gap baissier
Son plus haut reste **sous le plus bas** de la précédente.
:::
:::

L'indicateur trace chaque gap et suit ce qu'il devient : comblé par un retour du prix, ou toujours ouvert.

Un gap trahit un **déséquilibre brutal entre acheteurs et vendeurs**, le plus souvent provoqué par une nouvelle tombée hors séance. La zone laissée vide reste ensuite un repère que le marché a tendance à revisiter.

## Histoire

Les gaps font partie de l'analyse chartiste classique depuis ses débuts. **Robert D. Edwards et John Magee**, dans *Technical Analysis of Stock Trends* (1948), en ont fixé la classification encore utilisée aujourd'hui : gap commun, gap de rupture, gap de continuation (ou de mesure) et gap d'épuisement, chacun lu selon l'endroit de la tendance où il apparaît.

La tradition japonaise des chandeliers les connaît aussi, sous le nom de **fenêtres** : une fenêtre ouverte dans le sens de la tendance la confirme, et sa zone sert ensuite de support ou de résistance. Cette terminologie a été popularisée en Occident par **Steve Nison** au début des années 1990.

## Les bases

Un **écart minimum** en pourcentage (**0,1 %** par défaut) filtre les écarts insignifiants, pour qu'une série intraday bruitée ne signale pas un gap à chaque fraction de centime.

Chaque gap est matérialisé par un **rectangle couvrant la zone de prix laissée vide**, dans la couleur de hausse ou de baisse selon son sens.

#### Comblé ou ouvert

L'indicateur cherche ensuite la première bougie dont l'amplitude revient dans cette zone, ne serait-ce qu'en partie :

- s'il la trouve, le rectangle s'arrête là et le gap est marqué [comblé]{.muted}, en couleur plus pâle ;
- sinon, il court jusqu'au bord des données.

:::note Tout l'intérêt de l'outil
**Un gap non comblé reste une zone de déséquilibre**, souvent surveillée comme un aimant, ou comme support et résistance potentiels lors d'un retour du prix.
:::

## Ce qu'il faut rechercher

### Le gap de rupture

Il apparaît à la **sortie d'une zone de consolidation** ou à la cassure d'un niveau important : le prix quitte son range en laissant un vide derrière lui.

Accompagné d'un volume nettement supérieur à la moyenne, c'est le signe d'un changement d'opinion du marché. Il n'est souvent pas comblé avant longtemps, et [un gap de rupture qui reste ouvert confirme la cassure]{.up}.

### Le gap de continuation

En pleine tendance, après un premier mouvement déjà engagé, un nouveau gap dans le même sens témoigne d'une **tendance qui accélère**.

Les chartistes l'appellent aussi *gap de mesure*, parce qu'il se situe souvent vers le milieu du mouvement : la distance parcourue avant lui donne un ordre de grandeur de ce qui peut rester à parcourir.

### Le gap d'épuisement

Il survient **à la fin d'un mouvement long et rapide**, souvent sur un volume record : un dernier élan, après lequel le prix cale et revient rapidement combler le vide.

[Un gap comblé dans les quelques bougies qui suivent]{.warn} est le signe distinctif de l'épuisement. Suivi d'un gap en sens inverse, il isole une petite zone entre les deux : une *île de retournement*.

### Le gap ouvert comme repère

Un gap resté ouvert balise une zone que le prix n'a jamais traitée. Lors d'un retour, sa borne la plus proche agit souvent comme :

- **support**, pour un gap haussier ;
- **résistance**, pour un gap baissier.

À l'inverse, beaucoup de praticiens s'attendent à ce que le prix revienne tôt ou tard le combler. Les gaps communs, petits et sans contexte particulier, sont en général comblés rapidement et n'ont pas cette valeur de repère.

## Résumé

:::note
Les gaps signalent les **déséquilibres brutaux** du marché, et l'indicateur suit leur sort : comblés ou toujours ouverts. Leur sens dépend entièrement du contexte : sortie de range, milieu de tendance, fin de mouvement.
:::

Ce sens se confirme souvent après coup, selon qu'ils sont comblés vite ou non. On les lit avec le volume, la structure de la tendance (Zig Zag, supports et résistances) et les figures de chandeliers qui les entourent.

## Ce qu'il ne dit pas

- **Leur nombre ne dit rien en soi** : sur des bougies quotidiennes, l'essentiel des gaps correspond simplement à l'écart entre deux séances.
- **Pas de classement** : le type d'un gap (rupture, continuation, épuisement) ne se connaît souvent qu'avec la suite, et l'indicateur ne le classe pas.
- **Un comblement partiel suffit** : un gap est déclaré comblé dès qu'une bougie revient dans la zone ; un comblement complet peut demander davantage.`,

  patternRecognition: `**Cet indicateur repère automatiquement les figures chartistes classiques qui se forment sur les dernières bougies.**

Il cherche :

- les doubles sommets et doubles creux, l'épaule-tête-épaule ;
- les triangles, les drapeaux, la tasse avec anse ;
- le diamant et la vague de Wolfe ;
- les supports et résistances de court terme.

Il travaille sur une fenêtre récente : **au maximum 20 bougies** se terminant à la date limite des paramètres, par défaut la dernière bougie, si bien qu'elle avance toute seule. Il ne dresse pas l'inventaire de l'historique : il dit **ce qui est en train de se dessiner maintenant**.

Chaque figure trouvée est tracée avec son nom, dans la couleur de son biais.

## Histoire

L'analyse chartiste est née avec l'observation des cours de bourse à la fin du XIXᵉ siècle, dans le sillage de **Charles Dow**.

Dans les années 1930, **Richard W. Schabacker** en a fait le premier catalogue systématique (*Technical Analysis and Stock Market Profits*, 1932). Son beau-frère **Robert D. Edwards**, avec **John Magee**, l'a prolongé dans *Technical Analysis of Stock Trends* (1948), qui reste la référence des figures de retournement et de continuation : têtes et épaules, doubles sommets, triangles, drapeaux, diamants.

D'autres figures sont venues plus tard : la **tasse avec anse** a été décrite par **William O'Neil** dans *How to Make Money in Stocks* (1988), et la **vague de Wolfe** porte le nom de son auteur, **Bill Wolfe**.

## Les bases

L'indicateur identifie d'abord les **points pivots** de la fenêtre :

- un **sommet** : une bougie dont le plus haut dépasse strictement celui de ses deux voisines immédiates ;
- un **creux** : une bougie dont le plus bas est strictement inférieur à celui de ses voisines.

Il teste ensuite chaque famille de figure sur ces pivots, avec des critères chiffrés.

#### Les critères

- **Double sommet** (ou **double creux**) : les deux derniers sommets à moins de 1,5 % l'un de l'autre, séparés par un creux d'au moins 2 %.
- **Épaule-tête-épaule** (ou **inversée**) : sur les trois derniers sommets, une tête dépassant les deux épaules d'au moins 1 %, avec des épaules alignées à 3 % près.
- **Triangles** : les pentes de la ligne des sommets et de celle des creux sont comparées.
  - ascendant : plafond plat et creux montants ;
  - descendant : sommets descendants et plancher plat ;
  - symétrique : deux lignes qui convergent.
- **Drapeau** : un mouvement directionnel valant au moins trois fois l'amplitude moyenne des bougies (le mât), puis une consolidation deux fois plus étroite que ce mouvement.
- **Tasse avec anse** : un rebord revenant à moins de 5 % du point de départ, suivi d'un repli qui reprend au plus la moitié de la profondeur de la tasse.
- **Diamant** : des oscillations qui s'élargissent, puis se resserrent.
- **Vague de Wolfe** : cinq pivots alternés, chaque extrême dépassant le précédent de même nature.
- **Supports et résistances** : les pivots proches en prix, regroupés en un niveau.

#### Le tracé

Chaque figure est une ligne brisée passant par ses points, avec son nom au dernier point. Le drapeau est en pointillés ; les supports et résistances sont des lignes horizontales pointillées qui courent jusqu'au bord droit.

- figures [haussières]{.up} : couleur de hausse ;
- figures [baissières]{.down} : couleur de baisse ;
- figures neutres (triangle symétrique, diamant) : couleur de l'indicateur.

Si deux figures se terminent sur la même bougie, seule la première dans l'ordre de la liste est affichée.

## Ce qu'il faut rechercher

### Les figures de retournement

Le double sommet, l'épaule-tête-épaule et leurs versions inversées annoncent la fin possible d'une tendance. Elles n'ont de sens qu'**après une tendance à retourner** : un double sommet au milieu d'un range n'est qu'une oscillation de plus.

:::warn La validation reste à guetter
La figure n'est classiquement validée que par la cassure de sa *ligne de cou* : le creux entre les deux sommets, ou la ligne qui relie les creux de part et d'autre de la tête. L'indicateur ++ne le vérifie pas++.
:::

### Les figures de continuation

Les triangles et les drapeaux décrivent une **pause dans une tendance**.

- Le **drapeau** suit un mouvement rapide et se résout le plus souvent dans le sens de ce mouvement.
- Le **triangle ascendant** porte un [biais haussier]{.up}, le **descendant** un [biais baissier]{.down}.
- Le **symétrique** est neutre et se lit dans le sens de la tendance qui le précède.

Le signal, là encore, est la sortie de la figure, de préférence sur un volume en hausse.

### Le contexte : tendance, niveaux et volume

Une figure pèse d'autant plus :

- qu'elle s'appuie sur un niveau déjà connu : un support ou une résistance de plus long terme, un gap ouvert ;
- que le volume la confirme : volume qui décroît pendant la formation, puis qui gonfle à la cassure.

Les supports et résistances que l'indicateur trace lui-même aident à situer la figure dans son environnement immédiat.

### Revenir dans le passé avec la date limite

En fixant une date limite passée, on voit ce que l'indicateur détectait ce jour-là, sans les bougies suivantes. C'est le bon moyen de juger, sur un titre donné, **ce que ces figures ont réellement annoncé**, plutôt que de se fier à leur réputation.

## Résumé

:::note
L'indicateur balaie les 20 dernières bougies à la recherche des grandes figures de l'analyse chartiste et les dessine avec leur biais. Il attire l'œil sur une structure en formation, mais **une figure n'est qu'une hypothèse tant qu'elle n'est pas validée par une cassure**.
:::

On le lit avec la tendance de fond (moyennes mobiles, ADX), le volume, les supports et résistances de plus long terme et les figures de chandeliers qui marquent les points de retournement.

## Ce qu'il ne dit pas

Une figure reconnue est une **ressemblance géométrique**, pas une prévision : les critères ci-dessus décrivent une forme, jamais ce qui va suivre.

- **Des figures qui coexistent** : chaque famille est testée indépendamment, donc plusieurs figures peuvent apparaître sur la même fenêtre, y compris des figures qui se contredisent.
- **Le court terme seulement** : la fenêtre de 20 bougies laisse échapper une épaule-tête-épaule qui s'étend sur six mois.
- **Des définitions approchées** : le diamant et la vague de Wolfe n'ont pas de définition rigoureuse.
- **Des figures qui passent** : la fenêtre avance avec les données, et une figure affichée aujourd'hui peut disparaître demain.`,

  candleRecognition: `**Cet indicateur identifie la figure de chandelier japonais formée par la bougie du moment.**

Il répond à une seule question : *que raconte la dernière bougie, lue avec celles qui la précèdent ?*

Il ne parcourt pas l'historique : il examine la bougie de la **date limite**, par défaut la dernière, et nomme la figure qu'elle achève. L'étiquette se pose [sous la bougie]{.up} pour une figure haussière, [au-dessus]{.down} pour une figure baissière.

Ces figures servent à repérer les **hésitations et les retournements de court terme**, là où l'équilibre entre acheteurs et vendeurs bascule.

## Histoire

Les chandeliers japonais viennent des marchés à terme du riz du Japon, au XVIIIᵉ siècle, en particulier de la bourse de Dojima, à Osaka.

La tradition en attribue les principes au négociant **Munehisa Homma**, qui aurait étudié la psychologie des marchés à partir des prix de chaque séance. Les noms imagés des figures (marteau, étoile du soir, doji) viennent de cette tradition.

La méthode est restée propre au Japon jusqu'à ce que **Steve Nison** la fasse connaître en Occident avec *Japanese Candlestick Charting Techniques* (1991). La représentation en chandeliers est depuis devenue la norme des graphiques boursiers.

## Les bases

Une bougie se décompose en un **corps** (de l'ouverture à la clôture) et deux **mèches** (jusqu'au plus haut et au plus bas).

- un **grand corps** traduit une séance décidée, un **petit corps** une séance indécise ;
- une **longue mèche** montre un prix rejeté, poussé loin puis ramené.

#### Les figures reconnues

- **Étoile du matin ou du soir** : une première bougie franche (corps de plus de la moitié de son amplitude), une deuxième au corps minuscule, une troisième de couleur opposée à la première qui clôture au-delà du milieu de son corps.
- **Three inside up / down** : le corps de la deuxième tient entièrement dans celui de la première, puis une troisième, de couleur opposée à la première, clôture au-delà de son ouverture.
- **Avalante** : un corps plus grand, de couleur opposée, qui englobe entièrement celui de la bougie précédente.
- **Marteau, pendu, marteau inversé, étoile filante** : un petit corps collé à une extrémité et une longue mèche de l'autre côté, au moins deux fois plus longue que le corps.
- **Doji** : un corps quasi inexistant (au plus 10 % de l'amplitude), signe d'indécision.

:::note Une silhouette, deux figures
Le marteau et le pendu ont *exactement la même forme* (longue mèche basse), tout comme le marteau inversé et l'étoile filante (longue mèche haute). Seule **la tendance des cinq bougies précédentes** les distingue : la même forme est haussière après une baisse, baissière après une hausse, et n'est pas signalée sans tendance.
:::

Les figures sont testées de la plus spécifique à la plus générale (étoiles, *three inside*, avalantes, marteaux, doji), et **une seule est retenue par date**. Une figure de plusieurs bougies est soulignée par un trait pointillé qui les relie.

## Ce qu'il faut rechercher

### Les retournements en trois bougies

L'**étoile du matin** raconte un retournement en trois temps : une forte baisse, une séance d'hésitation au corps minuscule, puis une forte hausse qui efface une bonne partie de la baisse. L'**étoile du soir** est son miroir au sommet.

Le *three inside* suit le même schéma, avec une bougie centrale contenue dans la première : l'hésitation, puis la confirmation.

Ce sont les figures les plus abouties de la liste, parce que **la troisième bougie apporte déjà la confirmation**.

### L'avalante

Une bougie dont le corps englobe entièrement celui de la précédente, en sens inverse, montre **un camp qui reprend la main** en une séance.

Elle pèse d'autant plus :

- qu'elle survient après un mouvement net ;
- sur un niveau de support ou de résistance ;
- avec un corps grand par rapport aux bougies récentes.

### Une silhouette, deux sens : marteau et pendu

:::columns
:::up Marteau
Au terme d'une baisse : des vendeurs ont poussé le prix très bas avant d'être repoussés. La longue mèche basse est **un rejet**.
:::
|||
:::down Pendu
La même bougie au terme d'une hausse : une **pression vendeuse** est apparue dans la séance.
:::
:::

Le marteau inversé et l'étoile filante forment la même paire, avec une longue mèche haute. Dans les deux cas, on attend généralement **la bougie suivante** pour confirmer : une clôture au-delà du corps dans le sens annoncé.

### Le doji, l'indécision

Un doji isolé dans un range ne dit presque rien.

Après une longue tendance, en revanche, il marque un équilibre soudain entre acheteurs et vendeurs, parfois [le premier signe d'essoufflement]{.warn}. Il se lit toujours avec la bougie qui suit.

## Résumé

:::note
L'indicateur nomme la figure de chandelier formée par la bougie du moment, en tenant compte de la tendance qui la précède. Mais **une figure ne vaut que par son contexte** : la tendance qu'elle interrompt, le niveau où elle apparaît, le volume qui l'accompagne et la bougie qui la confirme.
:::

On le combine avec les supports et résistances, les figures chartistes, les gaps et un indicateur de momentum comme le RSI.

## Ce qu'il ne dit pas

:::warn Un contexte, pas un signal
Le marteau et le pendu le montrent bien : la même bougie, lue dans deux tendances, dit deux choses opposées.
:::

- **Une seule bougie** examinée, et une tendance de contexte limitée aux cinq bougies précédentes.
- **Ni niveaux de prix, ni volume, ni confirmation** par la bougie suivante.
- **Un pouvoir prédictif modeste et discuté** pour les figures de chandeliers prises isolément.`,

  candleDetection: `**Cet indicateur marque les figures classiques de chandeliers japonais.**

Par défaut, il ne lit que la **dernière bougie** : que raconte-t-elle, lue avec celles qui la précèdent ? Le réglage « Bougies analysées » passe à **tout l'historique**, pour voir où chaque figure est apparue et ce que le prix a fait ensuite.

Chaque bougie qui achève une figure reçoit un petit tag :

- [sous la bougie]{.up} pour une figure haussière ;
- [au-dessus]{.down} pour une figure baissière ou neutre.

Le survol de la bougie affiche le nom complet de chaque figure. Une même bougie peut en porter **plusieurs**, empilées : un doji libellule qui ferme aussi un harami, par exemple.

## Les figures détectées

#### Sur une bougie

- **Doji** (masqué par défaut), **doji libellule**, **doji pierre tombale** : un corps quasi nul (au plus 10 % de l'amplitude). La libellule n'a qu'une longue mèche basse, la pierre tombale qu'une longue mèche haute.
- **Marteau, pendu, marteau inversé, étoile filante** : un petit corps à une extrémité, et de l'autre côté une mèche au moins deux fois plus longue que le corps.

:::note Le sens vient de la tendance
Le marteau et le pendu ont la même silhouette, tout comme le marteau inversé et l'étoile filante. C'est **la tendance des cinq bougies précédentes** qui tranche : marteau et marteau inversé après une baisse, pendu et étoile filante après une hausse.
:::

#### Sur deux bougies

- **Avalement haussier ou baissier** : un corps de couleur opposée qui englobe entièrement celui de la bougie précédente.
- **Harami haussier ou baissier** : une grande bougie, puis une petite de couleur opposée dont le corps tient dans le sien.
- **Pénétrante** et **couverture en nuage noir** : après une grande bougie, une bougie de sens contraire qui ouvre au-delà de sa clôture et clôture au-delà du milieu de son corps, sans l'englober.

#### Sur trois bougies

- **Étoile du matin, étoile du soir** : une grande bougie, une petite qui reste au-delà de sa clôture, puis une bougie de sens contraire qui clôture au-delà du milieu de la première.
- **Bébé abandonné** : une étoile dont la bougie du milieu est un doji isolé par deux écarts, ses mèches ne touchant ni la bougie d'avant, ni celle d'après. Il remplace alors l'étoile.
- **Trois soldats blancs, trois corbeaux noirs** : trois grandes bougies de même couleur, chacune ouvrant dans le corps de la précédente et clôturant plus loin.
- **Trois à l'intérieur haussier ou baissier** : un harami (le corps de la 2ᵉ bougie tient dans celui de la 1ʳᵉ), confirmé par une 3ᵉ bougie qui clôture au-delà de l'ouverture de la 1ʳᵉ.

## Pourquoi le doji simple est masqué par défaut

Un corps de moins de 10 % de l'amplitude revient **plusieurs fois par mois** sur une action en journalier, et ne porte aucune direction à lui seul.

Affiché, il couvrirait le graphique de tags gris qui noient les figures utiles. Ses variantes orientées (libellule, pierre tombale), plus rares, restent affichées.

## Réglages

- **Bougies analysées** : « Dernière bougie » (une date limite permet de lire une bougie passée) ou « Tout l'historique ».
- **Figures affichées** : une case par figure.
- **Corps du doji, au plus** : 10 % de l'amplitude par défaut, de 1 à 30 %. Sert aussi au bébé abandonné.
- **Longue mèche** : au moins 2 × le corps par défaut, de 1 à 5.
- **Corps d'une grande bougie, au moins** : 50 % de l'amplitude par défaut. Il s'applique à la première bougie d'un harami, d'une étoile, d'une pénétrante, et à chaque soldat ou corbeau.
- **Tendance lue avant la bougie** : 5 bougies par défaut, de 2 à 50. Elle départage le marteau du pendu, le marteau inversé de l'étoile filante.

## Ce qu'il ne dit pas

:::warn Une forme, pas une prévision
Une figure de chandelier décrit ce qui s'est passé, pas ce qui va suivre.
:::

Elle ne vaut que par son contexte :

- la tendance qu'elle interrompt ;
- le niveau où elle apparaît ;
- le volume ;
- la bougie qui la confirme.`,

  ichimoku: `**L'Ichimoku Kinko Hyo, « l'équilibre en un coup d'œil », est un système complet d'analyse de tendance qui superpose cinq composantes au graphique des prix.**

Toutes sont construites sur des *milieux d'amplitude* (la moyenne entre le plus haut et le plus bas d'une période), et non sur des moyennes de clôtures.

D'un seul regard, il donne :

- le **sens** de la tendance ;
- sa **dynamique** ;
- les **supports et résistances** ;
- la **confirmation** par l'historique.

Sa pièce maîtresse est le **nuage** (*kumo*), une bande colorée qui sépare le régime haussier du régime baissier et sert de zone de support ou de résistance.

## Histoire

L'Ichimoku a été mis au point par le journaliste japonais **Goichi Hosoda**, qui signait sous le pseudonyme *Ichimoku Sanjin*. Il y a travaillé à partir de la fin des années 1930, avant de publier sa méthode à la fin des années 1960.

Les réglages d'origine, **9, 26 et 52**, reflètent le calendrier boursier japonais de l'époque, qui comptait six séances par semaine : une semaine et demie, un mois et deux mois de séances.

Longtemps cantonné au Japon, l'indicateur s'est répandu avec les logiciels d'analyse. Certains praticiens adaptent ces valeurs à la semaine de cinq jours, sans qu'aucun jeu de réglages ait remplacé l'original.

## Les bases

Cinq composantes, avec les réglages par défaut :

- **Tenkan** (ligne de conversion), milieu d'amplitude des 9 dernières bougies : l'équilibre de court terme ;
- **Kijun** (ligne de base), milieu d'amplitude des 26 dernières bougies : l'équilibre de moyen terme ;
- **Senkou A**, moyenne de la Tenkan et de la Kijun, décalée de 26 bougies vers l'avant ;
- **Senkou B**, milieu d'amplitude des 52 dernières bougies, décalé lui aussi de 26 bougies vers l'avant ;
- **Chikou** (ligne retardée), la clôture reportée 26 bougies en arrière.

#### Le nuage

La zone entre les deux Senkou forme le nuage :

:::columns
:::up Senkou A au-dessus
Le nuage prend la **couleur de hausse**.
:::
|||
:::down Senkou B au-dessus
Le nuage prend la **couleur de baisse**.
:::
:::

Les lignes ont des couleurs fixes : Tenkan orange, Kijun bleue, Senkou A dans la couleur de hausse, Senkou B dans celle de baisse, Chikou grise en tirets.

:::note Des lignes qui restent plates
Parce qu'elles reposent sur des milieux d'amplitude, la Tenkan et la Kijun **restent plates** tant que le plus haut et le plus bas de leur période ne changent pas. Une Kijun horizontale marque un niveau d'équilibre, vers lequel le prix revient souvent.
:::

Avec les réglages par défaut, il faut **78 bougies** d'historique (52 + 26) avant que le nuage n'apparaisse.

## Ce qu'il faut rechercher

### Le prix face au nuage

:::side
C'est la lecture de base :

- prix **au-dessus du nuage** : [régime haussier]{.up} ;
- prix **en dessous** : [régime baissier]{.down} ;
- prix **dans le nuage** : [pas de tendance]{.muted}.

Un nuage dans la couleur de hausse, sous un prix qui le surplombe nettement, décrit une tendance haussière installée. Le nuage sert alors de zone de support lors des replis.

[[illustration:example-ichimoku-up|Tendance haussière : dès qu'il apparaît, le nuage est dans la couleur de hausse et le prix reste au-dessus ; la Tenkan se tient presque toujours au-dessus de la Kijun.]]
:::

### Le croisement Tenkan / Kijun

:::side left
Quand la Tenkan passe au-dessus de la Kijun, la dynamique de court terme devient haussière ; en dessous, baissière.

Le signal pèse d'autant plus qu'il va **dans le sens du nuage** : un croisement haussier au-dessus du nuage est fort, le même croisement sous le nuage est faible.

[[illustration:example-ichimoku-reversal|Retournement : après le sommet, la Tenkan croise la Kijun à la baisse, le prix traverse le nuage puis passe dessous ; le nuage ne change de couleur que bien après.]]
:::

#### L'ordre d'un retournement

1. la Tenkan croise la Kijun ;
2. le prix traverse le nuage ;
3. le nuage lui-même change de couleur, bien plus tard.

### Le nuage comme support et résistance

**L'épaisseur du nuage** indique la résistance qu'il opposera : un nuage épais se traverse difficilement, un nuage fin se franchit facilement.

Une **Senkou B plate**, qui tient le même niveau pendant longtemps, forme un support ou une résistance particulièrement solide.

Enfin, **la ligne retardée** vérifie que le prix actuel domine bien celui d'il y a 26 bougies : une Chikou au-dessus des prix passés confirme une tendance haussière.

### Un marché sans tendance

:::side
L'Ichimoku dit clairement qu'il n'y a pas de tendance quand :

- le prix entre et sort du nuage sans cesse ;
- le nuage est fin et change souvent de couleur ;
- la Tenkan et la Kijun se croisent à répétition.

[Ses signaux sont alors à ignorer]{.warn} : c'est un outil de tendance.

[[illustration:example-ichimoku-range|Range : le prix traverse le nuage dans les deux sens, le nuage change de couleur à chaque oscillation, Tenkan et Kijun se croisent à répétition.]]
:::

## Résumé

:::note
L'Ichimoku réunit en un seul tracé la **tendance** (le prix face au nuage), la **dynamique** (la Tenkan face à la Kijun), les **supports et résistances** (le nuage et les lignes plates) et la **confirmation** (la Chikou). Un signal est solide quand tous ces plans vont dans le même sens.
:::

Il se complète :

- d'un outil qui mesure la force de la tendance : ADX ;
- d'un oscillateur, comme le RSI, pour juger des excès à l'intérieur d'une tendance.

## Ce qu'il ne dit pas

C'est un système complet, donc **lent**. Ses signaux arrivent confirmés et tardifs, ce qui est le compromis assumé de l'outil, et il est sans valeur dans un marché sans direction.

- **Pas de nuage « futur »** : ici, le nuage n'est pas dessiné au-delà de la dernière bougie, alors que beaucoup de plateformes le projettent 26 bougies en avant.
- **Des réglages conventionnels** : pensés pour des semaines de six séances, ils ne sont qu'une convention sur les marchés d'aujourd'hui.`,

  pivotPoints: `**Les points pivots sont une grille de niveaux horizontaux calculée à l'avance pour toute une période**, à partir du plus haut, du plus bas et de la clôture de la période précédente.

Chaque période en compte sept :

- le **pivot central** (PP) ;
- trois [**résistances**]{.down} au-dessus (R1, R2, R3) ;
- trois [**supports**]{.up} en dessous (S1, S2, S3).

La grille reste fixe jusqu'à la fin de la période (jour, semaine ou mois), puis une nouvelle est calculée : d'où l'aspect en escalier.

:::note L'idée clé
Ces niveaux sont des **repères objectifs, connus de tous dès l'ouverture**. Ils servent à situer le prix dans sa période, à fixer un objectif ou un stop, et à juger la force d'un mouvement d'après les niveaux qu'il franchit.
:::

## Histoire

Les points pivots viennent des **parquets des bourses de Chicago**, bien avant l'informatique. Chaque matin, les opérateurs du parquet (les *floor traders*) calculaient à la main un prix d'équilibre et quelques niveaux de part et d'autre, à partir du plus haut, du plus bas et de la clôture de la veille. D'où leur nom anglais de *floor pivots*.

La formule d'origine a ensuite donné des variantes :

- **Camarilla**, généralement attribuée au trader Nick Scott, à la fin des années 1980 ;
- **Woodie**, qui porte le surnom de son auteur, le trader américain Ken Wood ;
- **Fibonacci**, qui espace les niveaux selon les ratios tirés de la suite du même nom.

Les plateformes de trading en ont fait l'un des outils intraday les plus répandus.

## Les bases

Tout part de trois prix de la période précédente : son **plus haut**, son **plus bas** et sa **dernière clôture**. Leur moyenne donne le pivot central, le prix d'équilibre de la veille (ou de la semaine, ou du mois).

Les résistances et les supports s'en déduisent en ajoutant ou en retranchant tout ou partie de l'*amplitude* de cette période, l'écart entre son plus haut et son plus bas. Plus la période précédente a été agitée, plus la grille est large.

#### Quatre formules

:::columns
- **Classic** (par défaut) : le pivot est la moyenne haut-bas-clôture ; R1 et S1 sont le reflet du plus bas et du plus haut de part et d'autre du pivot, R2 et S2 à une amplitude du pivot, R3 et S3 plus loin encore.
- **Fibonacci** : même pivot, niveaux espacés de 38,2 %, 61,8 % et 100 % de l'amplitude.
|||
- **Woodie** : la clôture compte double dans le pivot, ce qui **rapproche la grille du dernier prix**.
- **Camarilla** : les niveaux partent de la clôture, par fractions étroites de l'amplitude. Une grille **beaucoup plus resserrée**, pensée pour le très court terme.
:::

Sur le graphique, chaque niveau est un trait pointillé qui couvre sa période, avec son nom (PP, R1, S1…) à gauche. Le pivot central prend la couleur de l'indicateur, les supports et les résistances une teinte neutre.

La première période de l'historique n'a pas de période précédente : [rien n'y est tracé]{.muted}.

## Ce qu'il faut rechercher

### Le prix face au pivot central

:::side
Le pivot central partage la période en deux camps :

- un prix qui s'installe au-dessus traduit un [**biais acheteur**]{.up} ;
- en dessous, un [**biais vendeur**]{.down}.

Un marché qui le traverse sans cesse dans un sens puis dans l'autre n'a pas de direction : la grille y sert de bornes plutôt que de cibles.

[[illustration:example-pivotPoints-uptrend|Tendance haussière : le prix se tient au-dessus du pivot central semaine après semaine et dépasse souvent R1.]]
:::

### Des objectifs et des stops tout faits

:::side left
Dans un biais acheteur, R1 puis R2 sont les objectifs naturels, et un retour sous le pivot invalide le scénario. Dans un biais vendeur, c'est l'inverse avec S1 et S2.

Comme ces niveaux sont connus de tous à l'avance, les ordres s'y accumulent : **le prix y ralentit souvent, ou y rebondit**.

[[illustration:example-pivotPoints-downtrend|Tendance baissière : sous le pivot central, le prix atteint régulièrement S1, l'objectif naturel d'un biais vendeur.]]
:::

### Cassure ou rejet d'un niveau

:::columns
#### Cassure
Un niveau franchi nettement et tenu **change de rôle** : une résistance cassée sert ensuite de support, et inversement.
|||
#### Rejet
Un prix qui perce un niveau en cours de bougie mais clôture de l'autre côté signe un **rejet**, souvent suivi d'un retour vers le pivot.
:::

Atteindre R3 ou S3 signale un mouvement [exceptionnel]{.warn} au regard de la période précédente.

### La bonne période de référence

La période de référence doit correspondre à l'horizon de travail :

- **journalière** pour l'intraday ;
- **hebdomadaire** (le réglage par défaut) pour des positions de quelques jours ;
- **mensuelle** pour des positions de plusieurs semaines.

:::warn Sur des bougies quotidiennes
Une grille journalière change à chaque bougie et n'apporte presque rien. La grille hebdomadaire y est bien plus lisible.
:::

## Résumé

:::note
Les points pivots transforment la période précédente en une **grille de repères connus de tous** : un pivot central qui sépare les camps acheteur et vendeur, des résistances et des supports qui servent d'objectifs, de stops et de seuils de cassure.
:::

Ils valent surtout par le consensus qu'ils créent : choisissez la formule et la période que regardent les intervenants de votre marché.

Ils se complètent bien :

- des niveaux tirés de l'historique (supports et résistances automatiques, profil TPO) ;
- d'un indicateur de tendance, qui dit s'il faut viser les niveaux suivants ou s'attendre à des rebonds.

## Ce qu'il ne dit pas

Leur seule autorité vient du fait que beaucoup de monde les regarde : c'est une prophétie en partie autoréalisatrice, **pas une propriété du marché**.

- Ils ignorent tout ce qui s'est passé avant la période précédente.
- Un gap d'ouverture peut rendre une grille caduque dès la première bougie.
- Les périodes sont découpées en **heure UTC** (la semaine commence le lundi, le mois le 1er) : pour une place qui ne vit pas à l'heure UTC, une période peut ne pas coïncider exactement avec les séances.`,

  supportResistance: `**Cet indicateur trace automatiquement les niveaux de prix qui ont le plus souvent arrêté le marché.**

:::columns
:::up Les supports
Les prix où **les baisses se sont arrêtées**.
:::
|||
:::down Les résistances
Les prix où **les hausses ont calé**.
:::
:::

Il fait le travail de l'œil qui cherche, sur un graphique, les prix où les sommets et les creux se répètent. Chaque niveau est tracé en pointillés depuis son premier contact jusqu'au bord droit, avec son prix et son **nombre de touches** (« ×3 » : trois sommets ou creux sur ce niveau).

Il sert à repérer les zones où le prix risque de ralentir, de rebondir ou de casser, et à y placer objectifs et stops.

## Histoire

Les notions de support et de résistance sont au cœur de l'analyse technique depuis ses débuts. Elles ont été codifiées en 1948 par **Robert Edwards et John Magee** dans *Technical Analysis of Stock Trends*, qui décrivent notamment l'**inversion des rôles** : un support cassé devient une résistance, et une résistance franchie devient un support.

La détection automatique repose sur une idée plus récente, les *extrêmes locaux* : une bougie dont le plus haut (ou le plus bas) dépasse celui de ses voisines. Les *fractales* popularisées par Bill Williams dans les années 1990 en sont la forme la plus connue.

La combinaison utilisée ici (extrêmes sur trois bougies de chaque côté, regroupement par proximité, classement par nombre de touches) est [propre à ce graphique]{.muted}.

## Les bases

Le calcul porte sur les N dernières bougies (**100** par défaut, 10 au minimum) et se fait en trois temps :

1. **Repérer les extrêmes locaux** : une bougie dont le plus haut dépasse strictement celui des trois bougies de chaque côté (un sommet), ou dont le plus bas est strictement sous le leur (un creux).
2. **Les regrouper par proximité** : deux points séparés de moins de 1 % de l'amplitude de la fenêtre forment un même niveau. Sans ce regroupement, on obtiendrait un niveau par sommet.
3. **En faire des niveaux** : chaque groupe donne un niveau au **prix moyen** de ses membres, avec son nombre de touches. Seuls les niveaux les plus touchés sont gardés (**6** au maximum par défaut).

:::note Un extrême isolé n'est pas un niveau
Un groupe d'un seul point est écarté : il faut **au moins deux touches** pour tracer un niveau.
:::

#### La couleur dit le rôle actuel

- [couleur de hausse]{.up} quand la dernière clôture est au-dessus : c'est un **support** ;
- [couleur de baisse]{.down} quand elle est en dessous : c'est une **résistance**.

Un niveau franchi change donc de couleur.

Les trois dernières bougies ne peuvent pas encore être des extrêmes : [il leur manque des voisines à droite]{.muted}.

## Ce qu'il faut rechercher

### Les niveaux les plus touchés

Plus un niveau a été touché, plus il est **structurant** : beaucoup d'intervenants s'en souviennent et y placent des ordres.

Un niveau « ×4 » mérite plus d'attention qu'un niveau « ×2 », et sa cassure, quand elle survient, a davantage de portée.

### L'inversion des rôles

:::side
Un support cassé devient souvent une résistance, et une résistance franchie un support : ceux qui ont acheté sur l'ancien plancher cherchent à sortir sans perte quand le prix y revient.

Le **changement de couleur** du niveau marque ce basculement. Le retour du prix sur le niveau par l'autre côté (le *pullback*) est le test classique d'une cassure.

[[illustration:example-supportResistance-downtrend|Tendance baissière : les niveaux laissés par la descente sont tous au-dessus des cours, tracés en résistances.]]
:::

### Les paliers d'une tendance

:::side left
Dans une tendance, les niveaux se forment surtout **pendant les pauses** : une consolidation laisse plusieurs sommets et creux au même prix.

- En hausse, ces paliers restent sous les cours et [servent d'appui lors des replis]{.up}.
- En baisse, ils restent au-dessus et [freinent les rebonds]{.down}.

[[illustration:example-supportResistance-uptrend|Tendance haussière : les paliers de consolidation laissent des supports sous les cours.]]
:::

### Le prix entre deux niveaux

Le niveau le plus proche au-dessus du prix et le plus proche en dessous délimitent le terrain de jeu immédiat : **un objectif d'un côté, un stop de l'autre**.

Un prix coincé entre deux niveaux rapprochés annonce souvent un range, dont la sortie sera la cassure de l'un des deux.

## Résumé

:::note
Cet indicateur relève, sur une fenêtre récente, **les prix où le marché a fait demi-tour plusieurs fois**, et les classe par nombre de touches ; leur couleur dit s'ils jouent aujourd'hui le rôle de support ou de résistance.
:::

Ils servent à placer objectifs et stops, et à juger une cassure : plus le niveau franchi était touché, plus elle compte.

Ils se complètent bien :

- des points pivots, des niveaux calculés à l'avance plutôt que relevés ;
- du Zig Zag, qui montre les sommets et les creux eux-mêmes ;
- du volume, pour juger si une cassure est portée par les échanges.

## Ce qu'il ne dit pas

L'analyse est **purement rétrospective**, et un niveau est un prix, pas une zone : le marché respecte rarement un niveau au centime près.

- **La fenêtre glisse** avec les nouvelles données : un niveau ancien finit par en sortir et disparaît de l'affichage, sans que le marché l'ait oublié pour autant.
- **La tolérance de regroupement est fixe** (1 % de l'amplitude de la fenêtre) : sur une fenêtre très étendue, des niveaux voisins peuvent fusionner ; sur un marché bruité, des sommets proches mais pas assez peuvent ne former aucun niveau.
- **Un nombre de touches ne dit rien du volume** échangé à ce prix.`,

  adx: `**L'ADX (Average Directional Index) mesure la force d'une tendance, jamais son sens.**

Il est accompagné de deux lignes directionnelles :

- [**+DI**]{.up}, la pression acheteuse ;
- [**−DI**]{.down}, la pression vendeuse.

:::columns
:::note ADX élevé
Une **tendance marquée**, qu'elle soit haussière ou baissière.
:::
|||
:::warn ADX bas
Un **marché sans direction**.
:::
:::

Les deux DI donnent le sens : celle qui domine l'autre indique quel camp mène.

On s'en sert avant tout comme d'un **filtre** : savoir si le marché se prête à une stratégie de suivi de tendance (moyennes mobiles, cassures) ou plutôt à une stratégie de range (oscillateurs, achat près du support et vente près de la résistance).

## Histoire

**J. Welles Wilder Jr.**, ingénieur en mécanique devenu trader, présente le *Directional Movement System* en 1978 dans *New Concepts in Technical Trading Systems*, le livre où il publie aussi le RSI, l'ATR et le Parabolic SAR.

Il cherchait à répondre à la question que se pose tout suiveur de tendance : *le marché est-il en tendance, ou non ?* Une méthode de suivi de tendance appliquée à un marché sans direction perd de l'argent la plupart du temps.

La période de **14** proposée par Wilder est toujours la norme, et le seuil de **25** s'est imposé comme repère usuel d'une tendance établie.

## Les bases

#### Les deux DI

Pour chaque bougie, on compare son plus haut et son plus bas à ceux de la bougie précédente. Si elle est allée plus haut que la précédente, davantage qu'elle n'est allée plus bas, c'est un *mouvement directionnel positif* ; dans le cas inverse, un mouvement directionnel négatif.

Ces mouvements sont lissés (Wilder, 14 bougies par défaut) puis rapportés à l'amplitude moyenne des bougies (le *range vrai*, celui de l'ATR) : on obtient +DI et −DI, deux pourcentages entre 0 et 100.

#### L'ADX

Il mesure l'**écart entre les deux DI**, rapporté à leur somme, et le lisse une seconde fois.

- Quand un camp domine nettement, l'écart est grand et l'ADX monte.
- Quand les deux camps se neutralisent, l'écart se réduit et l'ADX baisse.

:::note L'intuition
C'est pourquoi l'ADX monte **aussi bien dans une forte baisse que dans une forte hausse**.
:::

Le panneau affiche l'ADX en trait plus épais, les deux DI dans les couleurs de hausse et de baisse, et une ligne pointillée au seuil de tendance forte (25 par défaut).

#### Les repères

- **au-dessus de 25** : [une tendance établie]{.accent} ;
- **sous 20** : [un marché sans direction]{.warn} ;
- **entre les deux** : [une zone d'incertitude]{.muted}, où la pente de l'ADX compte plus que son niveau.

## Ce qu'il faut rechercher

### Une tendance forte qui se renforce

:::side
Un ADX au-dessus du seuil et orienté à la hausse confirme une tendance qui gagne en force.

Le sens se lit sur les DI : [+DI au-dessus de −DI pour une hausse]{.up}, l'inverse pour une baisse.

Dans cette configuration, les replis sont plutôt des occasions de suivre la tendance que des signaux de retournement.

[[illustration:example-adx-uptrend|Tendance haussière : l'ADX reste largement au-dessus du seuil, et +DI domine −DI du début à la fin.]]
:::

### Le croisement des DI

:::columns
:::up Signal d'achat
**+DI passe au-dessus de −DI** : le signal d'achat du système de Wilder.
:::
|||
:::down Signal de vente
**−DI passe au-dessus de +DI** : le signal de vente.
:::
:::

:::side left
Pris seuls, ces croisements sont **nombreux et souvent trompeurs**.

Ils gagnent en valeur quand l'ADX confirme qu'une tendance existe, ou qu'il se redresse juste après le croisement.

[[illustration:example-adx-reversal|Retournement : les DI se croisent après le sommet, l'ADX fléchit pendant la bascule puis remonte avec la baisse. Il mesure la force, pas le sens.]]
:::

### Un ADX qui retombe

Un ADX qui redescend depuis un niveau élevé signale un **essoufflement** : la tendance perd de sa vigueur, et le marché entre souvent dans une phase de consolidation.

Ce n'est [pas un signal de retournement]{.warn} : la tendance peut reprendre après la pause. C'est en revanche un bon moment pour resserrer ses stops ou alléger sa position.

### Un marché sans tendance

Un ADX bas et plat, sous 20, décrit un marché qui hésite : les croisements de DI s'y multiplient sans suite. Ce sont les phases où les stratégies de range fonctionnent le mieux.

Une **remontée de l'ADX depuis ces niveaux bas** annonce souvent le début d'une nouvelle tendance, dans le sens de la DI dominante.

## Résumé

:::note
L'ADX dit **si une tendance existe et quelle est sa force** ; les DI disent **dans quel sens** elle va.
:::

Ensemble, ils servent à :

- choisir sa stratégie : suivre la tendance au-dessus de 25, jouer le range sous 20 ;
- filtrer les signaux d'autres outils : ne garder un croisement de moyennes, une cassure ou un croisement de DI que lorsque l'ADX confirme.

Il se complète bien du Choppiness Index (une autre mesure du caractère directionnel), de l'ATR (l'amplitude des mouvements) et d'un stop suiveur comme le Parabolic SAR, conçu par Wilder pour les phases de tendance que l'ADX signale.

## Ce qu'il ne dit pas

:::warn Un indicateur tardif
Son **double lissage** le rend lent : l'ADX confirme une tendance déjà bien engagée, rarement son début, et met du temps à retomber après un retournement.
:::

- Il ne dit **ni le sens** (c'est le rôle des DI), **ni jusqu'où** ira le mouvement.
- Un ADX très élevé précède parfois l'épuisement de la tendance plutôt que sa poursuite.
- Les seuils de 20 et 25 sont des conventions : selon l'instrument et l'unité de temps, l'ADX peut vivre durablement au-dessus ou en dessous.`,

  chandelierExit: `**Le Chandelier Exit est un stop suiveur suspendu au plus haut récent**, à une distance mesurée en ATR, comme un lustre accroché au plafond (d'où son nom).

:::columns
:::up En position acheteuse
Le stop se place **sous le plus haut** des N dernières bougies.
:::
|||
:::down En position vendeuse
Symétriquement, **au-dessus du plus bas**.
:::
:::

Il sert à **sortir d'une position** au bon moment : rester dans la tendance tant qu'elle tient, et en sortir quand le prix recule plus que ce que la volatilité du moment justifie.

La version proposée ici en fait aussi un indicateur de régime : un seul stop est tracé à la fois, celui du sens en cours, et chaque bascule porte une étiquette [**Achat**]{.up} ou [**Vente**]{.down}.

## Histoire

Le Chandelier Exit est attribué au trader américain **Chuck LeBeau**, spécialiste des systèmes de trading sur contrats à terme, connu pour l'importance qu'il accordait aux stratégies de sortie.

Il a été popularisé au début des années 2000 par **Alexander Elder**, dans *Come Into My Trading Room* (2002). Il mesure la volatilité avec l'ATR, publié par **J. Welles Wilder** en 1978.

Les réglages classiques, **22 bougies** (à peu près un mois de séances) et **3 ATR**, viennent de cette tradition. La version de ce graphique, avec ses deux stops qui ne reculent pas et ses signaux d'achat et de vente, est adaptée d'un script Pine répandu.

## Les bases

Deux stops sont calculés à chaque bougie (3 × ATR sur 22 bougies par défaut) :

:::columns
#### Le stop long
Le **plus haut** des N dernières bougies, **moins** un multiple de l'ATR.
|||
#### Le stop court
Le **plus bas** des N dernières bougies, **plus** le même multiple.
:::

Par défaut, les extrêmes sont pris sur les **clôtures** plutôt que sur les mèches, ce qui rend le stop moins sensible à un pic isolé.

:::note Un stop qui ne recule jamais
Tant que le prix reste du bon côté, le stop long ne peut que monter, et le stop court que descendre. Si la clôture précédente est passée de l'autre côté, le stop repart de sa valeur brute au lieu de rester accroché à un niveau devenu caduc.
:::

#### Les bascules

- [à l'achat]{.up} quand une clôture passe au-dessus du stop court ;
- [à la vente]{.down} quand une clôture passe sous le stop long.

Un seul stop est alors tracé : sous les cours dans la couleur de hausse, au-dessus dans la couleur de baisse. La zone entre le prix et le stop actif est légèrement teintée, et un point marque chaque bascule, avec son étiquette.

## Ce qu'il faut rechercher

### Un stop qui accompagne la tendance

:::side
Dans une tendance solide, le stop monte sous les cours **sans être touché** : chaque nouveau plus haut le remonte d'autant.

C'est l'usage pour lequel il a été conçu : garder la position tant que la tendance tient, sans fixer d'objectif à l'avance.

[[illustration:example-chandelierExit-uptrend|Tendance haussière : le stop long monte sous les cours et n'est jamais touché, malgré les replis.]]
:::

### Le signal de sortie

:::side left
Une clôture sous le stop long met fin à la position acheteuse : l'étiquette [**Vente**]{.down} apparaît et le stop passe au-dessus des cours.

Au sommet d'une tendance, ce signal arrive forcément **après le plus haut**, à quelque 3 ATR de distance par construction : c'est le prix à payer pour ne pas sortir à chaque repli.

[[illustration:example-chandelierExit-reversal|Retournement : un seul signal Vente, quelques bougies après le sommet, puis le stop court accompagne la baisse.]]
:::

### Un multiplicateur à la mesure du marché

Le multiplicateur règle le compromis entre protection et respiration :

- **3 ATR** : le stop tolère les replis ordinaires ;
- **plus serré** (2 ATR ou moins) : il protège mieux le gain acquis, mais sort plus souvent pour rien ;
- **plus large** (4 ATR et plus) : il convient aux positions de fond sur des marchés nerveux.

### Les allers-retours en range

:::side
Sans tendance, le prix traverse sans cesse les stops : les signaux Achat et Vente s'enchaînent à quelques bougies d'intervalle, et [chacun coûte une petite perte]{.warn}.

Des bascules rapprochées sont le signe qu'il vaut mieux laisser l'indicateur de côté, ou attendre qu'un ADX ou un Choppiness Index confirme le retour d'une tendance.

[[illustration:example-chandelierExit-range|Range : les signaux Achat et Vente s'enchaînent, souvent à contretemps.]]
:::

## Résumé

:::note
Le Chandelier Exit place un stop à quelques ATR sous le plus haut récent (ou au-dessus du plus bas récent) et **ne le laisse jamais reculer** : il garde la position tant que la tendance tient, et la clôt quand le recul dépasse la volatilité habituelle.
:::

C'est un outil de **gestion de position** plus que d'entrée, qui donne le meilleur de lui-même dans une tendance établie.

Il se complète bien :

- de l'ADX ou du Choppiness Index, pour savoir si une tendance existe ;
- du Supertrend, une logique voisine, bâtie autour du prix médian plutôt que des extrêmes ;
- de l'ATR lui-même.

## Ce qu'il ne dit pas

:::warn Ce n'est pas un signal d'entrée
Une bascule arrive par construction **après** le retournement, et en range les signaux sont nombreux et perdants.
:::

- Comme tout stop suiveur, il sort aussi dans les replis profonds d'une tendance qui, elle, tient toujours.
- Le changement de sens se décide **sur les clôtures** : en cours de bougie, le prix peut passer sous le stop puis remonter sans déclencher de signal.
- Un gap peut faire passer le prix bien au-delà du stop, qui ne garantit donc **aucun prix de sortie**.`,

  trendCalculator: `**Un tableau de tendance sur 12 unités de temps à la fois, de 1 minute à 1 semaine**, dans son propre panneau sous le graphique.

Chaque rangée est calculée sur **les bougies de son unité de temps**, quelle que soit l'échelle affichée : le tableau est le même sur un graphique en 5 minutes ou en journalier.

## Ce que contient le tableau

Pour chaque unité de temps :

- le **RSI** et ses deux lissages, le **MACD** ;
- **cinq moyennes mobiles**, le **Supertrend** ;
- le **3 Line Break**, avec la durée et l'ampleur des tendances passées ;
- l'**ATR** et une **clôture estimée** ;
- un **score** haussier / neutre / baissier et un indice de **contre-tendance**.

Deux lignes de consensus résument les unités courtes (1 à 30 minutes) et l'ensemble. Chaque titre de colonne a sa bulle d'aide.

#### La jauge Verdict

En vue **Visuel**, chaque unité a une jauge **Verdict** : une barre qui part du centre, avec le score net à droite.

- [vers la droite, en vert]{.up} : haussier, score de **+15** et plus ;
- [vers la gauche, en rouge]{.down} : baissier, **−15** et moins ;
- [grise]{.muted} entre les deux.

Des **chevrons blancs** dans la barre montrent où va ce score.

## Chevrons › / ‹ : comment ils sont calculés

#### 1. Le score net de l'unité

Six indicateurs votent sur les bougies de l'unité : pente et signal du RSI, pente et signal du MACD, Supertrend, 3 Line Break. Chacun pèse selon son facteur des réglages « Score global » (et sa force, si les pondérations dynamiques sont actives).

On obtient une part haussière ▲ et une part baissière ▼ en % ; le **score net** vaut ▲ − ▼, de −100 à +100.

#### 2. La variation Δ

**Δ = score net actuel − score net 3 bougies clôturées plus tôt** sur la même unité.

Le score d'il y a 3 bougies est recalculé sur les bougies de l'unité privées de leurs 3 dernières, avec la même règle anti-repaint (dernière bougie clôturée pour les unités plus longues que 1 minute).

#### 3. Le nombre de chevrons, selon |Δ|

- moins de 3 points : [aucun chevron, le score est stable]{.muted} ;
- de 3 à 9 points : 1 chevron ;
- de 10 à 19 points : 2 chevrons ;
- 20 points et plus : 3 chevrons.

#### 4. Le sens

:::columns
:::up › vers la droite
Le score **monte** : la pression haussière augmente, ou la pression baissière diminue (une barre rouge qui raccourcit, une verte qui s'allonge).
:::
|||
:::down ‹ vers la gauche
Le score **baisse** : la pression baissière augmente, ou la pression haussière diminue.
:::
:::

#### Deux exemples

:::columns
:::note Ligne 10m
Score −17 maintenant, −25 il y a 3 bougies de 10 minutes.

Δ = −17 − (−25) = **+8**, donc **1 chevron ›** dans la barre rouge : la pression baissière diminue.
:::
|||
:::note Ligne 1h
Score +44 maintenant, +14 il y a 3 bougies d'une heure.

Δ = **+30**, donc **3 chevrons › › ›** dans la barre verte : la pression haussière augmente nettement.
:::
:::

#### Les cas particuliers

- **Cartes du haut** : « 1 min → 30 min » et « Toutes les UT » prennent la **moyenne des Δ** de leurs unités (celles qui en ont un), avec les mêmes seuils.
- **Pas de chevron** quand le score est stable (|Δ| < 3), ou quand l'historique de l'unité est trop court pour calculer le score d'il y a 3 bougies.
- **Barre trop courte** pour les contenir : les chevrons se placent juste après son extrémité, sur la piste.
- **Animation** : ils glissent doucement dans leur sens, sauf si le système demande moins d'animations.

Le survol d'une jauge le dit en clair, par exemple « Score −17, en hausse de +8 sur 3 bougies 10m : la pression baissière diminue ».

:::warn À garder en tête
Porté du script Pine « Calculateur tendance MTF ». Statistiques et score sont des **indications, pas des prédictions**.
:::`,
  confluence: `**Les prix où plusieurs niveaux importants tombent au même endroit** : une moyenne mobile d'une unité de temps, un retracement de Fibonacci, un point pivot, une bande de Bollinger, le plus haut de la veille, un chiffre rond…

Chacun attire les cours ou les fait rebondir ; **quand plusieurs se rejoignent, la zone compte davantage**.

L'indicateur rassemble les niveaux **actuels** de toutes les sources choisies, regroupe ceux qui sont proches et dessine une **bande** par zone de confluence sur le graphique des prix, plus soutenue quand le score est fort :

:::columns
:::up Sous le cours
Une bande **verte** : un support.
:::
|||
:::down Au-dessus du cours
Une bande **rouge** : une résistance.
:::
:::

L'étiquette à droite, par exemple « Confluence ×4 · 8 215–8 222 », donne le nombre de sources distinctes et les bornes de la zone.

## Les sources

La liste est dans les réglages de l'indicateur (onglet Entrées). Chaque source se coche ou se décoche, se règle, se retire ; le menu « Ajouter une source » en ajoute autant que vous voulez (par exemple SMA 50 en 1 h et SMA 200 en 1 jour).

:::columns
- **Moyenne mobile** SMA ou EMA : période et unité de temps (celle du graphique ou une autre, calculée sur ses propres bougies).
- **Fibonacci** : retracements 23,6 %, 38,2 %, 50 %, 61,8 % et 78,6 % du dernier swing (plus haut et plus bas des N dernières bougies), et en option les extensions 127,2 % et 161,8 %.
- **Points pivots** du jour, de la semaine ou du mois (P, R1 à R3, S1 à S3), formule classique, Fibonacci, Camarilla ou Woodie, calculés sur la période précédente.
- **Bandes de Bollinger** : bande haute, médiane et basse (période, écarts-types, unité de temps).
- **Plus haut et plus bas** de la veille, de la semaine ou du mois précédents (et en option leur clôture).
|||
- **Chiffres ronds** : un pas automatique d'après le cours (8 215 → tous les 50) ou choisi.
- **VWAP ancré** sur le début du jour, de la semaine ou du mois en cours (il faut du volume).
- **Profil TPO** de la période précédente : POC (prix le plus fréquenté), VAH et VAL (bornes de la zone de valeur, 70 %).
- **Sommets et creux** : les niveaux touchés au moins deux fois (méthode de « Support/Résistance (auto) »).
:::

[Le profil TPO est un profil de temps : le kit ne calcule pas de profil de volume.]{.muted}

## Le calcul

1. **Tolérance** : par défaut **0,25 × ATR 14** de l'unité du graphique (elle suit la volatilité), ou un pourcentage du cours.
2. **Regroupement** : les niveaux sont triés par prix ; une zone part du plus bas niveau restant et prend tous ceux qui sont à moins d'une tolérance au-dessus. Une zone n'est donc **jamais plus large qu'une tolérance**.
3. **Score** : pour chaque source distincte de la zone, son poids (1 par défaut, 0,5 pour les chiffres ronds) multiplié par le poids de son unité de temps.
4. **Filtre** : au moins **2 sources distinctes** et un **score d'au moins 2** ; puis les 3 zones les plus proches au-dessus du cours et les 3 plus proches en dessous.

#### Le poids des unités de temps

Moins de 1 h **0,75** ; 1 h **1** ; 4 h **1,25** ; 1 jour **1,5** ; 1 semaine **2** ; 1 mois **2,5**.

:::note Une source ne compte qu'une fois
Deux niveaux d'une même source (Fibo 50 % et 61,8 % du même swing) dans une zone ne comptent qu'une fois : c'est le nombre de sources **distinctes** qui fait la confluence.
:::

## Comment le lire

- **Survolez une zone** : la bulle liste chaque niveau qui la compose avec sa source et son prix exact (par exemple « SMA 50 (1H) 8 218,4 · Fibo 61,8 % 8 220,1 · Pivot R1 (jour) 8 216,9 »), le score et la distance au cours en ATR.
- Une bande **plus foncée** a un score plus fort : plus de sources, ou des sources d'unités plus longues.
- Les zones sont calculées sur la **dernière bougie** : elles bougent avec les cours (une moyenne mobile avance à chaque bougie), et sont les mêmes sur tout le graphique.
- Une source dont les bougies ne sont pas encore chargées, ou à l'historique trop court, est [simplement ignorée]{.muted}.

## Ce qu'il ne dit pas

:::warn Pas un signal d'achat ou de vente
Une zone est un endroit où **regarder la réaction des cours** (rejet, cassure, retour), et où placer un objectif ou un stop. Elle ne dit pas comment ils y réagiront.
:::`,
  mtfInertia: `**La force du mouvement en cours sur plusieurs unités de temps à la fois (5 min, 15 min, 1 h, 4 h et 1 jour par défaut), et leur synchronisation**, dans son propre panneau sous le graphique.

Chaque unité de temps est calculée sur **ses propres bougies**, quelle que soit l'échelle affichée : sur un graphique en 15 minutes comme en 1 heure, la ligne 4 h est la même.

Quatre éléments aident à juger si le mouvement va se poursuivre, s'essouffle, stagne ou risque de se retourner :

- une **inertie** de −100 à +100 par unité ;
- un **score global** ;
- un **bandeau de synchronisation** en fond ;
- une **phase** sur la dernière bougie.

## Comment il se lit

- **Les courbes fines** : l'inertie de chaque unité de temps (une couleur par unité, la légende donne la correspondance). Au-dessus de [+25, une hausse franche]{.up} ; sous [−25, une baisse franche]{.down} ; entre les deux, [un mouvement faible]{.muted}.
- **La courbe épaisse** : le score global, moyenne pondérée des unités (les grandes pèsent plus par défaut).
- **Le bandeau de fond** se teinte en vert (ou en rouge) quand au moins 60 % du poids des unités va dans le sens du score avec assez de force ; il est le plus soutenu quand **toutes** les unités sont alignées.

#### La phase

Elle s'affiche dans la légende du panneau, à côté du score, de la synchronisation et de l'accélération, toujours avec son sens ([vert ▲]{.up} à la hausse, [rouge ▼]{.down} à la baisse) :

- **Continuation haussière ▲ / baissière ▼** : fort, synchronisé, et l'inertie accélère dans le même sens ;
- **Essoufflement haussier ▲ / baissier ▼** : même sens, mais l'inertie décroît ou les unités ne suivent plus ;
- **Stagnation** : score faible, pas de mouvement exploitable, en gris ; « (biais haussier) » ou « (biais baissier) » quand le score atteint la moitié du seuil de stagnation ;
- **Retournement possible à la baisse ▼ / à la hausse ▲** : les petites unités partent à contre-sens des grandes, ou l'inertie freine brutalement ; le sens indiqué est celui du retournement attendu, celui des petites unités (ou de l'accélération).

:::note Les bulles d'aide
Chaque valeur de la légende (score, synchronisation, accélération, phase, chaque unité) a sa bulle au survol : le calcul et les réglages en cours, puis **le calcul pas à pas avec les chiffres de la bougie survolée**.
:::

## Affichage imbriqué (par défaut)

:::side
- **La plus longue unité** (1 jour par défaut) est la **courbe de référence**, la plus épaisse, tracée à son inertie (−100 … +100).
- **Chaque unité plus courte oscille autour de la courbe de l'unité juste au-dessus**, selon son écart avec elle.

[[illustration:mtfi-nest|Chaque unité oscille autour de la courbe de l'unité juste au-dessus : la 4H autour de la 1J, la 1H autour de la 4H.]]
:::

#### La position d'une courbe

Position = courbe de l'unité supérieure + a × (inertie de l'unité − inertie de l'unité supérieure).

a = **0,3** juste sous la référence (réglage « Amplitude des oscillations »), puis × 0,7 à chaque niveau plus bas (0,21, 0,147…). Les courbes restent donc serrées, comme une famille de courbes entrelacées.

#### La lecture

:::columns
:::up Au-dessus de sa courbe supérieure
L'unité **pousse plus à la hausse** que l'unité au-dessus d'elle.
:::
|||
:::down En dessous
Elle **pousse plus à la baisse**.
:::
:::

- Elle **croise** la courbe supérieure quand les deux inerties sont égales.
- Des **courbes collées** : unités alignées.
- Une petite unité qui **s'écarte franchement** : divergence (repli dans une tendance, ou début de retournement).

:::note Exemple
1J +40, 4H −20, 1H +60 :

- la 1J est tracée à **+40** ;
- la 4H à 40 + 0,3 × (−20 − 40) = **22**, sous la 1J : la 4H corrige ;
- la 1H à 22 + 0,21 × (60 − (−20)) = **38,8**, au-dessus de la 4H : rebond de court terme.
:::

#### Le tracé en détail

- **Courbes continues** : une unité plus longue que le graphique est un point à la clôture de chacune de ses bougies (la bougie en cours à sa valeur du moment), joints par une courbe lisse qui passe par chaque point sans le dépasser. C'est un tracé, pas un calcul : entre deux clôtures, la courbe rejoint déjà la clôture suivante. Une unité plus fine que le graphique est lissée sur 3 bougies.
- **Échelle** : l'échelle du panneau s'ajuste aux courbes tracées (0 toujours visible) ; les repères ±100 restent en pointillés discrets quand ils sont dans l'échelle. Le score passe en tirets gris, pour ne pas se confondre avec la courbe de référence.
- **Badges** : de petites pastilles « 5m », « 1H », « 4H », « 1J », « Score » posées le long de chaque courbe, dans sa couleur, pour la reconnaître (réglage « Afficher les badges des courbes », activé par défaut).
- **Couleurs** par défaut : 1J neutre (noir le jour, blanc la nuit), 4H rouge, 1H vert, 30m violet ; les autres unités ont chacune leur teinte. Mêmes couleurs dans la légende et sur les prix.
- **Épaisseur automatique selon l'UT** (activée par défaut) : la plus courte unité la plus fine, la plus longue la plus épaisse (de 1 à 3,5 px, réparties entre les unités choisies et recalculées quand vous en ajoutez ou en retirez) ; mêmes épaisseurs pour les droites sur les prix. Décochée : une épaisseur unique, réglable.
- **Absolu (autour de 0)**, dans les réglages : toutes les unités sur la même échelle fixe −100 … +100, sans lissage.

La légende, les bulles, le score, la synchronisation et la phase utilisent toujours les **inerties brutes** (dernière bougie clôturée de chaque unité) ; la bulle de chaque unité indique autour de quelle courbe elle est tracée et le calcul de sa position.

#### L'effet de bord à connaître

:::warn Quand la référence bouge, tout bouge
La position d'une unité part de la courbe de l'unité supérieure : si la 1J descend, la 4H et la 1H descendent aussi à l'écran, **même si leurs propres inerties n'ont pas changé**.
:::

:::side left
Exemple : 4H −20 et 1H +60 sans changement, la 1J passe de +40 à +10.

- Avant : 4H tracée à 40 + 0,3 × (−20 − 40) = **22**, 1H à 22 + 0,21 × 80 = **38,8**.
- Après : 4H à 10 + 0,3 × (−20 − 10) = **1**, 1H à 1 + 0,21 × 80 = **17,8**.

Les deux courbes ont baissé de **21 points**, soit 0,7 × 30 : la 4H suit la 1J (−30), mais son écart à elle grandit (0,3 × 30 = +9) ; la 1H suit la 4H point pour point, puisque son propre écart à la 4H n'a pas bougé.

[[illustration:mtfi-nest-shift|La 1J passe de +40 à +10 ; la 4H (−20) et la 1H (+60) ne changent pas. En imbriqué, leurs courbes descendent quand même ; en absolu, elles restent à plat.]]
:::

En règle générale, une baisse de Δ de la référence déplace toutes les courbes imbriquées de (1 − a) × Δ.

Pour savoir si une unité a vraiment faibli, lisez sa valeur dans la légende (inertie brute), ou passez en **Absolu** : chaque courbe y est tracée à sa propre inertie, et seules celles qui changent réellement bougent.

## Sur les prix

L'indicateur dessine aussi sur le graphique des prix ; chaque élément peut être masqué dans ses réglages et a sa bulle d'aide au survol :

- **Les pentes** : pour chaque unité, la droite de régression utilisée pour l'inertie, sur ses N bougies, dans la couleur de sa courbe ;
- **La bande ±1 ATR** autour de chaque droite : l'unité de mesure de la pente ;
- **Les changements de phase** : une petite étiquette colorée sur la bougie où la phase change (et tient au moins deux bougies) ;
- **Le fond teinté** quand toutes les unités sont synchronisées (100 %).

## Le calcul d'une unité de temps, pas à pas

Chaque unité est calculée **seule, sur ses propres bougies**, avec les réglages par défaut : N = 14, pente de régression, normalisation par l'ATR, sensibilité 0,3, accélération sur 3 bougies. Exemple avec la **1H** d'un indice qui monte.

[[illustration:mtfi-regression|Les 14 dernières clôtures 1H, la droite qui passe au plus près d'elles (pente +12,4 points par bougie) et la bande d'un ATR (48,2 points) de part et d'autre.]]

#### Étape 1, les 14 clôtures

Les clôtures des 14 dernières bougies 1H terminées : 18 537, 18 564, 18 557, 18 585, 18 580, 18 606, 18 601, 18 635, 18 635, 18 664, 18 655, 18 679, 18 682 et 18 708. Le prix monte, mais en dents de scie : certaines bougies reculent.

#### Étape 2, la pente de régression

On cherche la droite qui passe au plus près des 14 points (moindres carrés). Sa pente dit **de combien de points elle monte à chaque bougie**, en tenant compte de toutes les clôtures et pas seulement de la première et de la dernière.

Ici, la moyenne des clôtures vaut 18 620,6 et la droite va de 18 539,9 (bougie 1) à 18 701,3 (bougie 14) : +161,4 points en 13 intervalles, soit une **pente de +12,4 points par bougie 1H**.

- En formule : pente = Σ (k − 6,5) × (C_k − moyenne) / Σ (k − 6,5)², k = 0 … 13 ; le dénominateur vaut 227,5 pour 14 bougies.
- Avec la mesure « ROC » à la place : (dernière clôture − première) / 13 = (18 708 − 18 537) / 13 = 13,2 points par bougie ; plus simple, mais sensible au seul point de départ.

#### Étape 3, l'ATR de la même unité

12,4 points, est-ce beaucoup ? Cela dépend du symbole et de l'unité : 12 points par heure sur un indice à 18 600 n'ont rien à voir avec 12 points par jour sur une action à 50.

On compare donc la pente à l'ATR(14) **de la même unité** : la moyenne de Wilder des 14 dernières amplitudes vraies des bougies 1H (plus haut − plus bas, élargi au gap avec la clôture précédente). Ici, **ATR = 48,2 points** : une bougie 1H bouge typiquement de 48 points.

#### Étape 4, la pente normalisée r

r = pente ÷ ATR = 12,4 ÷ 48,2 = **0,257**. La droite monte d'un peu plus d'un quart d'ATR à chaque bougie.

r n'a pas d'unité : 0,257 veut dire la même chose sur le DAX en 1H, sur l'EUR/USD en 4H ou sur Apple en 1 jour.

- Normalisation « écart-type » : on divise par l'écart-type des 14 dernières variations de clôture.
- « 1 % du prix » : par 187 points ici (1 % de 18 708), [moins comparable d'une unité à l'autre]{.muted}.

#### Étape 5, l'inertie

:::side
inertie = 100 × tanh(r ÷ sensibilité) = 100 × tanh(0,257 ÷ 0,3) = 100 × tanh(0,857) = **+69,5**.

La tangente hyperbolique transforme r en une note bornée de −100 à +100 :

- près de 0, elle est presque proportionnelle (r = 0,05 → 16,5 ; 0,10 → 32,2) ;
- à r = sensibilité (0,3 ATR par bougie), l'inertie vaut **76** ; à la moitié (0,15), **46** ;
- au-delà, elle sature : 0,45 → 90,5, 0,6 → 96,4, 0,9 → 99,5.

[[illustration:mtfi-tanh|La courbe 100 × tanh(r ÷ 0,3) : presque une droite près de 0, puis elle se tasse vers ±100. À la sensibilité (0,3), l'inertie vaut 76 ; à 0,15, 46.]]
:::

Une tendance très raide ne dépasse jamais 100, et un seul excès ne fait pas exploser l'échelle. La sensibilité règle ce point de bascule : à 0,15, la même pente donnerait 93,7 ; à 0,5, 47,3.

Au-dessus de **+25** (seuil de force), le mouvement est jugé franc ; ici, [+69,5 est une hausse forte]{.up}.

#### Étape 6, l'accélération

On refait les étapes 1 à 5 trois bougies 1H plus tôt (il y a 3 heures, sur la fenêtre de 14 bougies décalée d'autant) : l'inertie valait alors **+61,5**. Accélération = 69,5 − 61,5 = **+8** : la hausse se renforce.

Une accélération négative avec une inertie positive veut dire que la hausse ralentit. Le « 3 » se compte en bougies de l'unité : 3 heures pour la 1H, 15 minutes pour la 5m, 3 jours pour la 1J.

## Du calcul de l'unité aux bougies du graphique

Le résultat de chaque unité est ensuite reporté sur les bougies du graphique affiché, sans changer de valeur.

[[illustration:mtfi-carry|À gauche, la 4H sur un graphique 30 min : une valeur en marches (celle de la légende et du score) et la courbe tracée qui passe par chaque clôture 4H. À droite, la 5m sur un graphique 15 min : valeur brute en dents de scie et son lissage sur 3 bougies.]]

#### Quelle bougie de l'unité ?

Sur chaque bougie du graphique, l'unité donne la valeur de sa **dernière bougie clôturée à la fin de cette bougie du graphique** (réglage « Bougies clôturées seulement », activé par défaut).

Exemple, la 4H sur un graphique 30 min : la bougie 30 min de 10 h 00 (fin 10 h 30) voit la 4H de 04 h à 08 h, car celle de 08 h à 12 h n'est pas finie ; la bougie de 11 h 30 (fin 12 h 00) voit déjà celle de 08 h à 12 h, qui se termine au même instant. La valeur 4H reste donc la même sur 8 bougies 30 min, puis change d'un coup.

:::note Pas de repaint
Une valeur passée ne change jamais après coup, puisqu'elle ne dépend que de bougies déjà terminées. Décoché, chaque bougie voit la bougie de l'unité **en cours** : plus réactif, mais la dernière valeur bouge jusqu'à la clôture de l'unité.
:::

#### Selon l'unité du graphique

- **Même unité que le graphique** : les valeurs sont celles des bougies du graphique, une par une.
- **Unité plus longue** (4H ou 1J sur un graphique 30 min) : pour le **tracé** seulement, en affichage imbriqué, l'unité devient un point à la clôture de chacune de ses bougies (la bougie en cours à sa valeur du moment), reliés par une courbe lisse qui passe par chacun sans le dépasser (interpolation cubique monotone). Exemple : clôtures 4H à +20 (08 h), +35 (12 h) et +52 (16 h) ; entre 12 h et 16 h, la courbe monte doucement de 35 vers 52 au lieu de rester en marche à 35. C'est un dessin : il rejoint déjà la clôture suivante, et son dernier segment se redessine tant que la bougie 4H en cours n'est pas finie.
- **Unité plus courte** (5m sur un graphique 15 min) : chaque bougie du graphique prend la dernière 5m finie, et cette valeur saute d'une bougie à l'autre. Pour le **tracé** seulement, en affichage imbriqué, elle est lissée par une moyenne exponentielle de 3 bougies : lissé = lissé précédent + 0,5 × (valeur − lissé précédent). Exemple : valeurs 40, 62, 18 → tracé 40, 51, 34,5.

:::warn La légende ne lisse rien
Les valeurs affichées dans la légende et les bulles, et celles qui servent au score, à la synchronisation et à la phase, sont toujours les **inerties brutes** de la dernière bougie clôturée de chaque unité, sans moyenne ni interpolation. En affichage **Absolu**, les courbes elles-mêmes sont tracées sans lissage.
:::

Une unité dont les bougies ne sont pas chargées, ou dont l'historique a moins de N bougies, n'a pas de valeur : elle est [retirée du calcul sur ces bougies]{.muted}.

## Poids, score et synchronisation

#### Les poids

Chaque unité a un poids, réglable ; par défaut 5m **1**, 15m **1**, 1H **1,5**, 4H **2**, 1J **2** (total 7,5). Les grandes unités pèsent plus : leur mouvement est plus lent mais plus solide.

[Autres poids par défaut : 1m et 2m 0,5, 3m 0,75, 10m 1, 30m et 45m 1,25, 2H 1,6, 3H 1,75, 1S 2.]{.muted}

#### Le score

La moyenne des inerties pondérée par ces poids. Avec 5m +62, 15m +55, 1H +69,5, 4H +40, 1J +31 :

(1 × 62 + 1 × 55 + 1,5 × 69,5 + 2 × 40 + 2 × 31) / 7,5 = 363,25 / 7,5 = **+48,4**.

Si la 1J n'avait pas de valeur, elle sortirait du calcul et le total des poids passerait à 5,5 : (62 + 55 + 104,25 + 80) / 5,5 = **+54,8**.

#### L'accélération globale

La moyenne pondérée des accélérations, de la même façon : avec +6, +4, +8, +3 et +1, (6 + 4 + 1,5 × 8 + 2 × 3 + 2 × 1) / 7,5 = **+4,0**.

#### La synchronisation

La part du poids des unités qui vont **dans le sens du score avec assez de force** : même signe que le score et inertie d'au moins 25 en valeur absolue.

1. Les cinq unités sont positives et au moins à +25 → 7,5 / 7,5 = [**100 %**]{.up}.
2. 5m +10 et 15m +15 (trop faibles), le reste inchangé → seules 1H, 4H et 1J comptent : (1,5 + 2 + 2) / 7,5 = **73 %**.
3. En plus, la 4H tombe à +20 → (1,5 + 2) / 7,5 = [**47 %**]{.warn}, sous le seuil de 60 % : le bandeau ne se teinte plus, et la phase ne peut plus être « Continuation ».

#### Petites et grandes unités

Pour la règle d'opposition, les unités disponibles sont coupées en deux par durée : la moitié la plus courte (5m et 15m) et la moitié la plus longue (4H et 1J). Avec un nombre impair, celle du milieu (1H) n'est dans aucun groupe.

Petites = (62 + 55) / 2 = **+58,5** ; grandes = (2 × 40 + 2 × 31) / 4 = **+35,5**.

## La phase, règle par règle

La phase de la bougie est donnée par **la première règle vraie**, dans cet ordre. Seuils par défaut : force 25, stagnation 15, synchronisation 60 %, accélération opposée 20.

[[illustration:mtfi-phase|Les cinq règles dans l'ordre, avec les chiffres de l'exemple : la règle 4 est la première vraie, la phase est « Continuation haussière ▲ ».]]

1. **Opposition → Retournement possible.** Petites et grandes unités de signes opposés, chacune au moins à 25 en valeur absolue. Exemple : 5m −45, 15m −38, 1H +10, 4H +50, 1J +42 → petites −41,5, grandes +46 : [**Retournement possible à la baisse ▼**]{.down}, dans le sens des petites unités, qui partent les premières.
2. **Score faible → Stagnation.** |score| < 15. Exemple : 5m +20, 15m −10, 1H +12, 4H +8, 1J +10 → score = (20 − 10 + 18 + 16 + 20) / 7,5 = **+8,5** : **Stagnation (biais haussier)**, car le score atteint la moitié du seuil (7,5) ; à +5, ce serait « Stagnation » sans biais.
3. **Freinage → Retournement possible.** Accélération × signe du score ≤ −20 : l'inertie recule fortement contre le mouvement. Exemple : score +48,4 mais accélération −25 → −25 ≤ −20 : [**Retournement possible à la baisse ▼**]{.down}, dans le sens de l'accélération.
4. **Élan aligné → Continuation.** Synchronisation ≥ 60 % et accélération × signe du score ≥ −2 (une accélération opposée de moins de 10 % du seuil compte comme nulle : le bruit d'une inertie déjà proche de ±100). Exemple : synchronisation 100 %, accélération +4,0 → [**Continuation haussière ▲**]{.up}.
5. **Sinon → Essoufflement.** Le score garde son sens mais l'élan ou l'alignement manque. Exemple : même bougie avec une accélération de −8 (règle 3 : −8 > −20, fausse ; règle 4 : −8 < −2, fausse) → **Essoufflement haussier ▲** ; de même avec une synchronisation de 47 % (exemple 3 ci-dessus), même si l'accélération est positive.

## Exemple chiffré

Réglages par défaut (N = 14, ATR, sensibilité 0,3, force 25, stagnation 15, synchronisation 60 %, accélération opposée 20), sur une bougie en hausse :

[[illustration:mtfi-schema|De la pente d'une unité à la phase : l'exemple ci-dessous, en image.]]

1. **Pente** : la régression des 14 dernières clôtures 1 h monte de **+12,4 points par bougie**.
2. **Normalisation** : l'ATR(14) en 1 h vaut **48,2 points**, donc r = 12,4 / 48,2 = **0,257 ATR par bougie**.
3. **Inertie** : 100 × tanh(0,257 / 0,3) = **+69,5**, un mouvement haussier fort.
4. **Les autres unités**, calculées de la même façon : 5 min **+62** (poids 1), 15 min **+55** (poids 1), 4 h **+40** (poids 2), 1 jour **+31** (poids 2) ; le 1 h pèse 1,5.
5. **Score** = (62 + 55 + 1,5 × 69,5 + 2 × 40 + 2 × 31) / 7,5 = **+48,4**.
6. **Synchronisation** : les cinq unités sont positives et au moins égales à 25, soit **100 %** du poids.
7. **Accélération** : variations sur 3 bougies de +6, +4, +8, +3 et +1 ; moyenne pondérée = **+4,0**.
8. **Phase** : règle 1, petites unités (+58,5) et grandes (+35,5) du même sens ✗ ; règle 2, |48,4| < 15 ✗ ; règle 3, accélération +4,0 ≤ −20 ✗ ; règle 4, synchronisation 100 % ≥ 60 % et accélération +4,0 ≥ −2 ✓ → [**Continuation haussière ▲**]{.up}.

:::warn Contre-exemple
Avec la même bougie mais une accélération de **−25**, la règle 3 est vraie → **Retournement possible à la baisse ▼**, le sens de l'accélération.
:::

## Ce qu'il ne dit pas

:::warn Pas un signal d'achat ou de vente
Une phase « Continuation » décrit le mouvement présent, elle **ne garantit pas la suite**.
:::

- Les grandes unités réagissent lentement : un retournement s'y voit après coup.
- Les petites unités n'ont de l'historique que sur les derniers jours : sur un graphique journalier, leurs lignes ne couvrent que la fin.

## Réglages

- **Unités de temps et poids**, N ;
- **mesure** (pente de régression ou ROC) et **normalisation** (ATR, écart-type des variations, 1 % du prix) ;
- **sensibilité** et longueur de l'**accélération** ;
- **seuils** de force, de stagnation, de synchronisation et d'accélération opposée ;
- **tracé** des unités (lignes ou histogrammes), éléments affichés dans le panneau et sur les prix (pentes, bande ATR, changements de phase, fond synchronisé) et couleurs.`,
  maRibbon: `**Six moyennes mobiles tracées ensemble sur les prix, avec un remplissage aux couleurs de l'arc-en-ciel entre chacune**, de la plus courte (rouge) à la plus longue (violet).

Par défaut, six **moyennes exponentielles** de la clôture sur **8, 13, 21, 34, 55 et 89** bougies, des nombres de la suite de Fibonacci.

Le ruban montre d'un coup d'œil si la tendance est la même à toutes les échelles, du très court au plus long terme.

## Lecture

:::columns
:::up Haussier aligné
Chaque moyenne est au-dessus de la suivante, **la plus courte en haut**. Le ruban s'ouvre en éventail sous les prix : la tendance est installée à toutes les échelles.
:::
|||
:::down Baissier aligné
L'ordre inverse, **la plus courte en bas**. Le ruban s'étale au-dessus des prix.
:::
:::

[Mixte]{.warn} : les moyennes se croisent, le ruban se resserre ou s'emmêle. C'est un range, un essoufflement ou un retournement en cours.

#### Les autres repères

- **Un ruban large** signale une tendance forte ;
- **un ruban qui se pince** annonce souvent une pause ;
- un petit triangle [▲]{.up} marque la bougie où l'alignement devient complètement haussier, [▼]{.down} complètement baissier.

## Couleurs selon la tendance

Avec l'option « Couleurs selon la tendance », les bandes changent de palette selon l'alignement :

- un **dégradé de verts** quand les six moyennes sont rangées en hausse ;
- un **dégradé de rouges** quand elles le sont en baisse ;
- l'arc-en-ciel **s'atténue** tant que l'alignement est mixte.

La légende donne les six valeurs et l'état de l'alignement.

## Réglages

Le type de moyenne (EMA, SMA, WMA ou Hull), chaque longueur, chaque couleur, l'opacité des bandes (25 % par défaut) et les triangles ▲ / ▼ se règlent.

## Ce qu'il ne dit pas

:::warn À retenir
Comme toute moyenne mobile, le ruban **suit les prix avec retard** : il confirme une tendance plus qu'il ne l'anticipe.
:::

Un alignement complet arrive souvent tard dans le mouvement, et en range les moyennes s'emmêlent sans rien dire d'utile.`,
  longSignal: `**Cet indicateur pose une pastille verte « L » sous la bougie où six conditions haussières sont réunies à la clôture.**

Elles sont calculées sur les bougies du graphique, à partir de quatre outils : le **RSI**, deux **moyennes du RSI**, le **MACD** et le **Three Line Break**.

## Les six critères

Une bougie est LONG quand, à sa clôture :

1. **Three Line Break haussier** : la brique en cours du 3 Line Break (sur les clôtures, 3 lignes) est haussière, et au moins une brique haussière a été posée ;
2. **SMA 14 du RSI au-dessus de la SMA 50 du RSI** ;
3. **SMA 14 du RSI en hausse** : plus haute que sur la bougie précédente ;
4. **RSI 14 au-dessus de 50** ;
5. **RSI 14 plus haut qu'il y a 3 bougies** ;
6. **MACD 12/26/9 au-dessus de sa ligne de signal**.

:::note L'idée
Chaque critère vérifie un aspect de l'élan : la structure des clôtures (1), la tendance du RSI (2 et 3), son niveau et sa pente (4 et 5), le MACD face à sa ligne de signal (6). La pastille n'apparaît que quand **tous concordent**.
:::

Tant qu'une valeur est encore en amorçage (moins de 50 valeurs de RSI pour la SMA lente, par exemple), son critère est compté faux.

## Lecture du graphique

Par défaut, la pastille n'apparaît que sur **la première bougie** où les six critères deviennent vrais, quand la précédente ne les réunissait pas : [un départ de série]{.up}, pas chaque bougie d'une tendance déjà installée.

- L'option « Pastille sur chaque bougie valide » marque toutes les bougies où les conditions sont vraies.
- Le survol d'une pastille rappelle les six critères.

## Réglages

Se règlent : les périodes du RSI, des deux SMA et du MACD, le nombre de lignes du Line Break, le seuil de 50, le décalage de 3 bougies et la couleur de la pastille.

## Ce qu'il ne dit pas

:::warn À retenir
Le signal **confirme un élan haussier déjà en cours** : tous ses composants suivent le prix. Il arrive donc après le début du mouvement, jamais avant.
:::

Il ne donne **ni stop ni objectif**, et une pastille n'est définitive qu'à la clôture de sa bougie.`,
  supertrendStrategy: `**Cette stratégie prend un trade à chaque retournement du Supertrend**, avec un stop et trois objectifs posés dès l'entrée.

Elle trace la ligne du Supertrend (mêmes réglages : ATR 10, multiplicateur 3 par défaut), puis chaque trade de son entrée à sa sortie, et résume les résultats dans la légende.

## Les règles

:::columns
:::up Achat ▲B
Quand le Supertrend **passe haussier**, à la clôture de la bougie du signal.
:::
|||
:::down Vente ▼S
Quand le Supertrend **passe baissier**, à la clôture de la bougie du signal.
:::
:::

- **Stop loss** : la valeur de la ligne Supertrend sur la bougie d'entrée. Il reste **fixe** pendant tout le trade.
- **Distance D** : l'écart entre le prix d'entrée et ce stop, le risque pris (1 R).
- **Objectifs**, dans le sens du trade : TP1 = entrée ± **1** × D, TP2 = ± **1,5** × D, TP3 = ± **2** × D. Les trois multiplicateurs se règlent.

#### La fin du trade

Après TP1 ou TP2, le trade continue vers les objectifs suivants, stop inchangé. Il se termine au premier de ces trois événements :

1. le [stop est touché]{.down} ;
2. [TP3 est touché]{.up} ;
3. le signal inverse apparaît : sortie à la clôture de la bougie où le trade opposé commence.

:::note Une hypothèse prudente
Sur une bougie qui touche à la fois le stop et un objectif, **le stop est compté en premier** : l'ordre des prix à l'intérieur de la bougie n'est pas connu.
:::

## Lecture du graphique

Chaque trade est dessiné de son entrée à sa sortie :

- une zone [rouge]{.down} entre l'entrée et le stop, le risque ;
- une zone [verte]{.up} entre l'entrée et TP3, l'objectif ;
- la ligne d'entrée en pointillés, le stop en rouge, les trois objectifs en vert de plus en plus franc.

Une coche ✓ marque la bougie où un objectif est atteint, une croix ✕ celle où le stop est touché. Le dernier trade porte les étiquettes SL, TP1, TP2 et TP3 avec leur prix.

## Statistiques

La légende résume tous les trades terminés de l'historique chargé :

- leur **nombre** ;
- la part qui a atteint **TP1, TP2 et TP3**, et la part **sortie au stop** ;
- le **gain moyen en R** : −1 au stop, +2 au TP3 par défaut, sinon l'écart à la sortie divisé par D.

Le calcul porte sur la position entière, sans frais ni glissement.

## Ce qu'il ne dit pas

:::warn À retenir
Ce sont des **statistiques passées**, sur les seules bougies chargées : elles aident à comparer des réglages, pas à prédire le prochain trade.
:::

Sans frais ni glissement, et avec des entrées à la clôture exacte, les résultats réels sont toujours un peu moins bons. Et comme tout suiveur de tendance, la stratégie enchaîne les retournements perdants quand le marché fait du surplace.`,
  expectedVolatility: `**Cet indicateur trace, pour chaque période, jusqu'où le prix peut raisonnablement aller depuis son ouverture**, d'après l'amplitude moyenne des périodes précédentes : l'ATR.

Au début de chaque période (un jour, une heure, une bougie de 4 heures, ou chaque bougie de l'échelle courante), il pose des niveaux horizontaux qui tiennent toute la période :

- l'**ouverture**, la médiane ;
- l'**ouverture plus et moins un ATR** ;
- l'**ouverture plus et moins la moyenne de l'ATR**.

Ces bandes donnent l'ordre de grandeur du déplacement « normal » sur la période : de quoi fixer un objectif réaliste, placer un stop hors du bruit, ou reconnaître une séance qui sort de l'ordinaire.

## Histoire

L'ATR (*Average True Range*) a été publié par **J. Welles Wilder** en 1978, dans *New Concepts in Technical Trading Systems*. Il mesure l'amplitude moyenne des bougies en tenant compte des gaps, et sert depuis de mesure de volatilité de référence pour dimensionner stops et positions.

Projeter cette amplitude autour de l'ouverture est une pratique répandue en intraday : une version simple du *mouvement attendu* que les traders d'options déduisent, eux, de la volatilité implicite.

L'indicateur est porté d'un script Pine (« Volatilité attendue du jour (ATR) »). La combinaison de deux bandes, l'une sur l'ATR et l'autre sur sa moyenne, figées à l'ouverture de chaque période, est **propre à cet indicateur**.

## Les bases

L'ATR est calculé sur les bougies de l'**échelle choisie** : quotidiennes avec « 1 jour », d'une heure avec « 1 heure », et ainsi de suite. Si l'échelle choisie n'est pas plus large que celle du graphique, l'indicateur prend l'échelle courante : chaque bougie a alors ses propres niveaux.

À l'ouverture de chaque période, il prend l'ATR et sa moyenne de la **dernière période clôturée**, jamais celle en cours, qui n'est pas encore connue.

:::columns
#### Ouverture ± ATR
En **trait plein orange** : l'amplitude récente, lissée sur **9 périodes** par défaut.
|||
#### Ouverture ± moyenne de l'ATR
En **tirets cyan** : l'amplitude habituelle sur un horizon plus long, la moyenne des **14 derniers ATR**.
:::

La médiane, l'ouverture de la période, est tracée en pointillés gris.

:::note Des niveaux figés
Les niveaux **ne bougent plus** de toute la période, quoi que fasse le prix. La période en cours est prolongée jusqu'à sa fin prévue.
:::

Seules les dernières périodes sont tracées (**5** par défaut). Chaque ligne porte une étiquette « Volatilité attendue - … » avec son niveau, et la légende donne l'ATR et sa moyenne pour la période survolée.

## Ce qu'il faut rechercher

### Une période qui a déjà fait son chemin

Quand le prix atteint la bande ouverture + ATR, ou ouverture − ATR, la période a déjà parcouru son amplitude habituelle.

Le mouvement peut se prolonger, mais c'est moins probable qu'en début de période :

- [un endroit logique pour prendre une partie de ses gains]{.up} ;
- [un mauvais endroit pour entrer dans le sens du mouvement]{.warn}.

### Des objectifs et des stops à la mesure du marché

Les bandes donnent des distances réalistes. Un objectif au-delà de la bande ATR suppose une séance exceptionnelle ; un stop placé tout près de l'ouverture, loin à l'intérieur des bandes, sera souvent touché par le simple bruit.

Comme les niveaux sont connus dès l'ouverture, ils se prêtent bien à un **plan de séance écrit à l'avance**.

### Une volatilité au-dessus ou en dessous de la normale

Comparez les deux bandes :

:::columns
:::warn Bande ATR plus large
La volatilité récente dépasse son habitude : des séances plus agitées, des stops à élargir.
:::
|||
:::note Bande ATR plus étroite
Le marché est plus calme que d'ordinaire. Ces phases de compression précèdent souvent un regain d'activité.
:::
:::

### Une séance qui sort du cadre

Un prix qui dépasse franchement la bande ATR, jusqu'à deux ATR ou plus, signale une séance hors norme : une annonce, une publication, un choc de marché.

Ce n'est pas le moment de parier sur un retour dans les bandes : **le cadre habituel ne s'applique plus**.

## Résumé

:::note
La volatilité attendue fixe, dès l'ouverture de chaque période, **l'amplitude que le prix parcourt d'habitude**, à partir de l'ATR et de sa moyenne.
:::

Elle aide à :

- placer des objectifs et des stops réalistes ;
- ne pas courir après un mouvement qui a déjà fait sa période ;
- repérer les phases où la volatilité s'écarte de sa normale.

Pensée pour l'intraday, elle se complète de l'ATR lui-même, des points pivots (des niveaux eux aussi fixés à l'ouverture, mais tirés des prix de la période précédente) et des bandes de Bollinger, qui mesurent la dispersion autour d'une moyenne plutôt qu'autour de l'ouverture.

## Ce qu'il ne dit pas

:::warn L'erreur classique
Prendre les bandes pour un objectif ou une limite. Elles n'ont **aucune direction**, et un jour d'annonce peut dépasser deux ou trois ATR.
:::

Les niveaux décrivent l'amplitude passée, pas un niveau que le marché devrait atteindre.

Ils sont calculés sur l'historique chargé : l'ATR d'une échelle plus large demande assez de bougies pour s'amorcer (9 jours en « 1 jour » avec les réglages par défaut), et rien n'est tracé avant.`,

  rangeDetection: `**Cet indicateur repère tôt un marché qui entre en range**, une phase sans direction entre un plafond et un plancher, et dessine la zone en rectangle sur les prix.

Il croise trois signes qui accompagnent presque toujours une consolidation :

- des **volumes qui baissent** ;
- une **volatilité qui se contracte** ;
- un **Choppiness Index (CHOP) qui monte**.

Son but est d'annoncer le range **dès ses premières bougies**, sans attendre que le rectangle saute aux yeux. De quoi adapter sa conduite : cesser de suivre une tendance qui s'éteint, jouer les bornes du range, ou guetter la cassure qui le terminera.

## Histoire

Chacune des trois notions a son origine :

- le **range**, ou *rectangle*, est l'une des figures de consolidation décrites en 1948 par **Robert Edwards et John Magee** dans *Technical Analysis of Stock Trends*, qui notaient déjà que les volumes tendent à s'y tarir ;
- l'**ATR** a été publié par **J. Welles Wilder** en 1978 pour mesurer la volatilité ;
- le **Choppiness Index** a été conçu par le trader australien **E. W. Dreiss** pour distinguer un marché qui avance d'un marché qui tourne en rond, avec des seuils tirés des ratios de Fibonacci (38,2 et 61,8).

La combinaison des trois, avec ses deux degrés de détection et ses rectangles, est **propre à ce graphique** : c'est un indicateur de la bibliothèque, rangé dans l'onglet « Communauté ».

## Les bases

Trois conditions sont surveillées à chaque bougie :

1. **Le volume** : la moyenne courte du volume (10 bougies) passe nettement sous la moyenne longue (30 bougies).
2. **La volatilité** : l'ATR, rapporté au cours, tombe dans le quart le plus bas de ses valeurs des 100 dernières bougies.
3. **Le CHOP** : le Choppiness Index monte au-dessus de 50, puis de 61,8.

:::note Pourquoi le CHOP qui monte, et pas qui baisse ?
Un CHOP **élevé** signifie un marché haché, sans tendance : c'est le signal de range. Un CHOP qui baisse annonce au contraire une tendance qui démarre.
:::

[Sous 38,2]{.warn}, tant qu'il ne remonte pas, le marché est jugé franchement directionnel et aucun range n'est annoncé, quoi que disent le volume et la volatilité.

#### Deux degrés par condition

- Elle **commence** quand sa pente va dans le sens d'un range : moyenne courte du volume en baisse et sous la longue, ATR qui baisse de plus en plus vite ou déjà sous sa médiane, CHOP au-dessus de 50 et en hausse.
- Elle est **établie** quand son seuil est franchi.

:::columns
:::warn Range probable
**Deux conditions sur trois lancées**, sans attendre qu'elles soient établies. Si aucune ne l'est encore, le signal doit tenir deux bougies de suite.
:::
|||
:::note Range confirmé
**Les trois conditions lancées**, dont au moins deux établies.
:::
:::

La légende donne l'état et un **score** de 0 à 100 % : une condition établie compte pour 1, une condition qui commence pour ½.

#### Le rectangle

Il part de la première bougie détectée et s'étend tant que le range tient, entre le plus haut et le plus bas de ses bougies. Il s'arrête sur une **cassure** (une clôture au-delà du rectangle de plus d'un ATR) ou après quelques bougies sans signal.

- [Tirets orange]{.warn} : range probable ;
- [trait plein bleu]{.accent} : range confirmé.

Sur un symbole sans volume (indice, devise), seules la volatilité et le CHOP comptent, et les deux doivent alors concorder.

## Ce qu'il faut rechercher

### Une pause dans la tendance

:::side
Une tendance ne progresse pas en ligne droite : elle alterne poussées et paliers.

L'indicateur repère ces paliers dès leur formation : volumes en retrait, bougies plus courtes, CHOP qui grimpe.

Tant que le rectangle tient, la tendance est en suspens ; [une cassure dans son sens la relance]{.up}.

[[illustration:example-rangeDetection-uptrend|Tendance haussière : un palier est détecté, puis confirmé, et se termine par une cassure vers le haut.]]
:::

### Probable, puis confirmé

Un range probable, en tirets orange, est **une alerte** : deux des trois signes sont là, mais le marché peut encore repartir en tendance.

Quand le rectangle passe en trait plein bleu, les trois signes concordent : le marché est réellement entré en consolidation. Le score de la légende suit cette montée en puissance d'une bougie à l'autre.

### Un range au sommet

:::side left
Après une longue hausse, un range qui se forme près des plus hauts traduit un équilibre retrouvé entre acheteurs et vendeurs.

C'est souvent une simple pause, mais c'est aussi la forme que prennent beaucoup de sommets : [une sortie par le bas d'un tel range]{.down} est un signal de retournement à prendre au sérieux.

[[illustration:example-rangeDetection-reversal|Retournement : un range probable se forme autour du sommet, avant que la baisse ne s'installe.]]
:::

### La cassure

Le rectangle se termine sur une clôture qui en sort de plus d'un ATR, libellée [« cassure ↑ »]{.up} ou [« cassure ↓ »]{.down}.

C'est la suite logique d'un range : une compression de la volatilité est souvent suivie d'une expansion. ++La direction de cette cassure n'est pas annoncée++ par l'indicateur.

## Résumé

:::note
La détection de range précoce combine **trois signes de consolidation** (volumes en baisse, volatilité contractée, CHOP en hausse) pour annoncer un range dès ses débuts, d'abord probable, puis confirmé, et le délimite en rectangle jusqu'à sa cassure.
:::

Elle aide à cesser de suivre une tendance qui s'essouffle et à préparer la suite. Elle se complète :

- du **Choppiness Index** et de l'**ATR** seuls, pour lire chaque condition en détail ;
- des **bandes de Bollinger**, dont le resserrement dit la même compression ;
- des **supports et résistances automatiques**, qui donnent les bornes que le range respecte.

## Ce qu'il ne dit pas

Ni la **sortie** du range, ni sa direction.

:::warn Le prix de la précocité
Une détection précoce se trompe plus souvent : un range « probable » peut repartir en tendance quelques bougies plus tard, et un rectangle en cours peut encore s'élargir ou s'éteindre avec les bougies suivantes.
:::

Une zone terminée plus courte que la durée minimale est écartée : les tout petits ranges ne sont pas montrés. Et sur un symbole sans volume, la détection repose sur deux signes au lieu de trois.`,

  srBounce: `**Cet indicateur détecte les zones de support et de résistance, et estime pour chacune le pourcentage de chance que le prix y rebondisse au prochain contact.**

Chaque zone est tracée en rectangle, avec son prix et sa probabilité de rebond :

- [en vert sous le prix]{.up} : un support ;
- [en rouge au-dessus]{.down} : une résistance.

L'estimation cumule cinq indicateurs classiques (**ATR, moyennes mobiles simple et exponentielle, ADX et bandes de Bollinger**) et l'historique propre de la zone : combien de fois le prix y a déjà rebondi, combien de fois il l'a cassée.

L'option « Détail du calcul » écrit sous chaque zone les facteurs qui pèsent le plus, avec leur effet en points.

## Histoire

Les notions de support et de résistance sont aussi anciennes que l'analyse technique elle-même. **Charles Dow**, à la fin du XIXᵉ siècle, et après lui **Robert Edwards et John Magee** (*Technical Analysis of Stock Trends*, 1948) décrivent déjà ces niveaux où les acheteurs ou les vendeurs reprennent la main.

Les outils utilisés ici sont plus récents : l'ATR et l'ADX de **J. Welles Wilder** (1978), les bandes de **John Bollinger** (années 1980).

La combinaison est **propre à ce graphique** : elle reprend des règles de lecture largement partagées (un niveau souvent respecté est solide, une tendance forte casse les niveaux, une volatilité qui se contracte annonce une cassure) et les chiffre pour chaque zone.

## Les bases

#### Les zones

Le calcul repère les sommets et les creux locaux des dernières bougies (une bougie plus haute, ou plus basse, que ses voisines de chaque côté), puis regroupe ceux qui tombent au même prix, **à une demi-ATR près**.

Chaque groupe d'au moins deux pivots forme une zone, de son pivot le plus bas à son plus haut. Sous le prix actuel, c'est un support ; au-dessus, une résistance.

#### L'historique

Chaque contact passé de la zone est suivi :

:::columns
:::up Il a tenu
Le prix s'en est ensuite éloigné d'**au moins 1 ATR** du côté d'où il venait.
:::
|||
:::down Il a cédé
Le prix a clôturé à **plus d'une demi-ATR** de l'autre côté.
:::
:::

Le taux de tenue, lissé pour ne pas conclure sur un seul contact, est le point de départ de l'estimation.

#### Les facteurs de marché

Ils s'ajoutent à ce point de départ, ou s'en retranchent :

- **Pivots** : plus de sommets ou de creux au même prix, niveau plus reconnu ;
- **ADX et ±DI** : une tendance forte (ADX au-dessus de 25) qui va vers la zone [la casse plus souvent]{.down} ; un marché sans tendance (ADX sous 20) [respecte mieux ses niveaux]{.up} ;
- **ATR** : une volatilité qui s'emballe (ATR à plus de 130 % de sa moyenne) affaiblit les niveaux, une volatilité calme les renforce ;
- **Moyennes mobiles dans la zone** : une EMA 20, une SMA 50 ou une SMA 200 qui passe dans la zone la renforce (support ou résistance « dynamique ») ;
- **Tendance des moyennes** : un support tient mieux quand le prix est au-dessus de la SMA 200 et que l'EMA 20 est au-dessus de la SMA 50 ; une résistance, dans le cas inverse ;
- **Bandes de Bollinger** : la bande inférieure dans un support (ou la supérieure dans une résistance) signale un prix étiré, favorable au rebond ; des bandes très resserrées annoncent au contraire une cassure.

:::note Le résultat
Le tout est ramené à une probabilité **entre 5 et 95 %**. Une zone sous 50 % est tracée en tirets.
:::

## Ce qu'il faut rechercher

### Un range bien défini

:::side
Dans un marché sans tendance, les mêmes zones arrêtent le prix à chaque passage : l'historique de tenue est excellent, et l'ADX faible ajoute encore des points.

Ce sont les situations où les probabilités sont **les plus hautes**, et où acheter près du support ou vendre près de la résistance a le plus de sens.

[[illustration:example-srBounce-range|Range : support et résistance testés à plusieurs reprises, probabilités de rebond au-dessus de 80 %, détail du calcul sous chaque zone.]]
:::

### Des supports en escalier dans une tendance

:::side left
En tendance haussière, chaque palier de consolidation laisse un support sous les cours.

Les supports récents, alignés avec la tendance des moyennes, obtiennent [les probabilités les plus élevées]{.up} ; les plus anciens, souvent cassés au passage, moins.

[[illustration:example-srBounce-uptrend|Tendance haussière : les paliers de consolidation deviennent des supports, les plus récents sont les plus solides.]]
:::

### Une zone qui a déjà cédé

:::side
Une zone cassée plusieurs fois perd sa crédibilité : son historique la pénalise, et elle tombe autour de 50 % ou en dessous, tracée en tirets.

Après un retournement, [les anciens supports devenus résistances]{.warn} sont à surveiller avec prudence.

[[illustration:example-srBounce-reversal|Retournement : les anciennes zones, cassées plusieurs fois, tombent autour de 50 % de rebond.]]
:::

### Le détail qui change la lecture

Lisez le détail du calcul avant de vous fier au chiffre : **un 70 % porté par l'historique de la zone** n'a pas la même valeur qu'un 70 % porté par une moyenne mobile qui passe par là.

:::warn Signaux d'alerte
Un facteur ADX fortement négatif (une tendance qui fonce vers la zone) ou des bandes de Bollinger resserrées, même sur une zone réputée solide.
:::

## Résumé

:::note
L'indicateur donne, pour chaque support et chaque résistance détectés, une **estimation chiffrée de la probabilité de rebond**, en croisant l'historique de la zone avec la tendance (ADX, moyennes), la volatilité (ATR, Bollinger) et la confluence des moyennes mobiles.
:::

Il est le plus fiable sur les zones **testées plusieurs fois**, et en marché sans tendance.

Confirmez un rebond par le comportement du prix au contact (mèches, chandeliers de retournement) et par le volume.

## Ce qu'il ne dit pas

:::warn L'erreur classique
Lire le pourcentage comme une probabilité mesurée. C'est une **estimation construite à partir de règles d'analyse technique et de l'historique du titre**, pas une probabilité calibrée statistiquement.
:::

Il classe les zones entre elles et dit lesquelles ont le plus d'arguments ; il ne garantit rien.

Les zones et les probabilités sont recalculées à chaque nouvelle bougie, et une publication, une annonce ou un gap peuvent effacer un niveau d'un coup.`,

  correlation: `**Le coefficient de corrélation mesure à quel point deux instruments évoluent ensemble**, sur une échelle de −1 à +1.

- [**+1**]{.up} : ils évoluent parfaitement en phase. Quand l'un monte, l'autre monte aussi, dans une proportion constante ;
- [**0**]{.muted} : aucun lien lisible sur la fenêtre ;
- [**−1**]{.down} : ils évoluent en parfaite opposition. Quand l'un monte, l'autre descend.

Il compare le cours du graphique à celui d'un **second symbole**, choisi à l'ajout de l'indicateur, sur une fenêtre glissante (**20 bougies** par défaut), et trace le résultat dans son propre panneau.

Il sert à vérifier une **diversification**, à repérer un **instrument qui se décroche** de ceux qui l'accompagnent d'habitude, et à suivre les liens entre marchés : une action et son indice, une devise et une matière première, des actions et des taux.

## Histoire

Le coefficient utilisé ici est celui de **Karl Pearson**, statisticien britannique, qui le formalise dans les années 1890 en prolongeant les travaux de **Francis Galton** sur la corrélation, menés quelques années plus tôt à propos de l'hérédité. C'est encore aujourd'hui la mesure de liaison la plus utilisée en statistique.

En finance, la corrélation prend toute son importance en 1952 avec **Harry Markowitz** et sa théorie du portefeuille : le risque d'un portefeuille ne dépend pas seulement du risque de chaque titre, mais aussi de la façon dont les titres évoluent ensemble.

La corrélation glissante, recalculée bougie après bougie, est devenue l'outil courant pour suivre ces liens dans le temps.

## Les bases

Sur chaque fenêtre de N bougies, l'indicateur compare les écarts des deux séries à leur propre moyenne :

:::columns
#### La corrélation se renforce
Quand les deux sont **au-dessus** de leur moyenne en même temps, ou **en dessous** en même temps.
|||
#### Elle s'affaiblit
Quand l'une est au-dessus pendant que l'autre est en dessous ; à force, elle devient négative.
:::

Le résultat est ramené entre −1 et +1, quelle que soit l'échelle des deux prix : un titre à 10 et un indice à 7 000 se comparent sans difficulté.

:::note Sur les niveaux, pas sur les variations
Le calcul porte sur les **niveaux de clôture**, pas sur les variations d'une bougie à l'autre. La clôture du second symbole est reportée sur chaque bougie du graphique (dernière valeur connue), ce qui aligne deux marchés aux horaires différents.
:::

Le panneau trace la courbe, une ligne à zéro et deux lignes pointillées à plus et moins le seuil de corrélation forte (**0,7** par défaut).

## Ce qu'il faut rechercher

### Une corrélation forte et stable

Au-dessus du seuil de +0,7, les deux instruments racontent la même histoire.

:::warn Le même pari, deux fois
Deux positions dans le même sens sur des instruments corrélés à 0,9 ne sont pas deux paris : c'est **le même pari pris deux fois**, avec le double du risque.
:::

À l'inverse, l'un peut servir d'indicateur avancé ou de confirmation pour l'autre.

### Une corrélation négative

Sous −0,7, les deux instruments se compensent : ce que l'un perd, l'autre tend à le gagner. C'est la propriété recherchée d'une **couverture**.

Elle n'est [jamais garantie]{.warn} : une corrélation négative peut s'effacer, voire s'inverser, au moment précis où l'on comptait sur elle.

### Une rupture de corrélation

Deux instruments habituellement solidaires qui cessent de l'être signalent souvent qu'il se passe quelque chose sur l'un des deux : une nouvelle propre à l'entreprise, un changement de régime, une rotation entre secteurs.

La chute brutale d'une corrélation longtemps élevée mérite qu'on **cherche ce qui l'explique** avant de s'appuyer sur l'ancien lien.

### Une corrélation qui flotte autour de zéro

Une courbe qui oscille autour de zéro sans jamais s'en écarter durablement décrit deux marchés qui obéissent à des moteurs différents : [une vraie source de diversification]{.up}.

Si elle passe sans cesse d'un extrême à l'autre, la fenêtre est probablement trop courte pour en tirer une conclusion.

## Résumé

:::note
Le coefficient de corrélation dit, sur une fenêtre glissante, si deux instruments évoluent **ensemble** (près de +1), **en opposition** (près de −1) ou **indépendamment** (près de 0).
:::

Il sert à :

- juger la diversification réelle d'un ensemble de positions ;
- choisir une couverture ;
- repérer les ruptures de lien qui signalent un changement.

Il se complète d'une mesure de volatilité comme l'ATR : deux instruments très corrélés mais de volatilités différentes ne portent pas le même risque.

## Ce qu'il ne dit pas

:::warn L'erreur classique
Prendre une corrélation pour une causalité. **Elle n'en est pas une**, et elle n'est pas stable : elle se calcule sur une fenêtre et change avec elle.
:::

Deux actifs peu corrélés en temps calme peuvent le devenir bien davantage dans une panique, exactement au moment où la diversification comptait.

Calculée sur les niveaux de prix, elle peut aussi tromper : deux instruments sans aucun lien mais tous deux en tendance haussière afficheront une corrélation élevée.

Et une fenêtre courte réagit vite mais donne des valeurs instables, quand une fenêtre longue lisse au point de masquer une rupture récente.`,

  tpo: `**Le TPO (Time Price Opportunity) mesure le temps que le marché a passé à chaque niveau de prix**, et non le volume qui s'y est échangé.

Chaque séance est découpée en blocs de temps (**30 minutes** par défaut). Chaque bloc dépose une marque, une lettre ou un chiffre, sur tous les niveaux de prix qu'il a visités.

Empilées ligne par ligne, ces marques dessinent un **profil** couché à côté des bougies : large là où le marché a stationné, étroit là où il n'a fait que passer.

:::columns
:::note Prix acceptés
Là où le profil est **large** : acheteurs et vendeurs s'y sont longuement trouvés.
:::
|||
:::warn Prix rejetés
Là où il est **étroit** : le marché les a traversés en vitesse.
:::
:::

## Histoire

Le TPO est la brique de base du **Market Profile**, conçu par **J. Peter Steidlmayer**, opérateur sur le parquet du Chicago Board of Trade, et mis à la disposition des intervenants par cette bourse au milieu des années 1980.

Steidlmayer voulait rendre visible ce que les opérateurs du parquet sentaient d'instinct : le marché cherche en permanence le prix qui permet le plus d'échanges, et **le temps passé à un prix mesure son acceptation**.

Le découpage en périodes de 30 minutes, notées chacune par une lettre, vient de cette origine. Le profil de volume (*volume profile*), qui compte des volumes plutôt que du temps, en est un cousin plus récent.

## Les bases

Pour chaque séance, ici un jour calendaire, l'indicateur découpe l'étendue de prix (du plus bas au plus haut de la séance) en lignes égales, **24** par défaut.

Il parcourt ensuite la séance bloc par bloc : chaque bloc marque toutes les lignes que ses bougies ont touchées, avec sa lettre (A pour le premier bloc, B pour le suivant…) ou son numéro. Les marques s'alignent de gauche à droite dans l'ordre chronologique, et leur couleur évolue du premier au dernier bloc de la séance.

#### Trois repères, tracés en pointillés

- le **POC** (*point of control*), la ligne la plus marquée : le prix où le marché a passé le plus de temps ;
- le **VAH** et le **VAL**, le haut et le bas de la **zone de valeur** : les lignes autour du POC qui regroupent **70 %** des marques.

Hors de la zone de valeur, les marques sont plus pâles.

:::warn Sur des bougies longues, une approximation
Sur des bougies plus longues qu'un bloc (un graphique quotidien, par exemple), le chemin du prix à l'intérieur de chaque bougie n'est pas connu. L'indicateur suppose un trajet ouverture, plus bas, plus haut, clôture pour une bougie haussière (ouverture, plus haut, plus bas, clôture pour une baissière). Le profil n'est exact qu'avec des bougies plus courtes que les blocs.
:::

## Ce qu'il faut rechercher

### Le point de contrôle

Le POC est le prix que le marché a jugé **le plus juste** pendant la séance. Il agit comme un aimant : dans une séance calme, le prix qui s'en éloigne tend à y revenir.

Le POC de la séance précédente reste une référence pour la suivante, souvent testée dès l'ouverture.

### La zone de valeur

La zone de valeur concentre l'essentiel de l'activité.

:::columns
#### Ouverture dans la zone de la veille
Plutôt une **séance d'équilibre**, où le prix circule entre VAH et VAL.
|||
#### Ouverture au-dehors
Une question se pose : soit le prix est [rejeté]{.warn} et revient dans l'ancienne zone, soit il est **accepté** et le marché cherche une nouvelle valeur, souvent dans le sens de l'ouverture.
:::

### La forme du profil

- **En cloche**, large au milieu et étroit aux extrémités : une séance équilibrée ;
- **long et maigre**, avec peu de marques à chaque prix : une séance de tendance, où le marché n'a stationné nulle part ;
- **renflé en haut** (en forme de « P ») ou **en bas** (en forme de « b ») : un mouvement suivi d'une acceptation au nouveau niveau.

### Les zones étroites

Les lignes qui n'ont reçu qu'une ou deux marques sont des prix que le marché a traversés vite, sans s'y attarder.

- Aux extrémités, elles marquent souvent **un rejet net** ;
- au milieu du profil, elles **séparent deux zones d'acceptation**.

Le prix a tendance à les retraverser vite, lui aussi.

## Résumé

:::note
Le TPO montre **où le marché a passé son temps** pendant chaque séance : le POC pour le prix le plus accepté, la zone de valeur pour l'essentiel de l'activité, les zones étroites pour les prix rejetés.
:::

Il aide à lire l'équilibre ou le déséquilibre d'une séance et à fixer des références pour la suivante.

Il se complète du VWAP (le prix moyen pondéré par les volumes), des points pivots et des supports et résistances automatiques, qui donnent d'autres niveaux à confronter aux siens.

## Ce qu'il ne dit pas

Il décrit **où le marché s'est tenu**, pas où il va.

Et il compte du temps, pas des transactions : un palier longuement visité dans le calme peut peser moins qu'un passage bref sur un volume massif.

Les séances sont des jours calendaires, pas les horaires d'une place précise ; et sur des bougies plus longues que les blocs, le profil repose sur un trajet supposé à l'intérieur de chaque bougie, pas sur les échanges réels.`,

  freeCashFlow: `**Le flux de trésorerie disponible (en anglais *free cash flow*, FCF) est l'argent qui reste à l'entreprise une fois payées ses dépenses d'exploitation et ses investissements.**

C'est l'argent réellement disponible pour rembourser une dette, verser un dividende, racheter des actions, financer une acquisition ou renforcer la trésorerie.

:::note L'idée clé
Le bénéfice net dit ce que l'entreprise a gagné *sur le papier*. Le flux de trésorerie disponible dit ce qu'elle a **effectivement encaissé**, une fois son outil de production entretenu et développé.
:::

C'est l'une des mesures préférées des investisseurs pour juger de la qualité d'un résultat et de la capacité d'une entreprise à se financer seule.

## Histoire

Des trois grands états financiers, le tableau des flux de trésorerie est le plus récent. Il n'est devenu obligatoire aux États-Unis qu'en 1987 (norme FAS 95), puis s'est imposé à l'international avec la norme IAS 7.

Il répond à un constat simple : une entreprise peut afficher des bénéfices et manquer d'argent, parce que ses ventes ne sont pas encore encaissées, que ses stocks gonflent ou que ses investissements absorbent tout.

La notion de *free cash flow* s'est répandue à la même époque. L'économiste **Michael Jensen** lui a donné une place centrale en 1986 : une entreprise qui dégage beaucoup de trésorerie sans projets rentables où l'investir est tentée de la gaspiller, d'où l'intérêt de la rendre aux actionnaires. C'est aussi la matière première des évaluations par actualisation des flux futurs (la méthode *DCF*).

[Ce n'est pas un agrégat normalisé]{.warn} : aucune norme comptable n'en fixe la définition, et chaque source peut le calculer un peu différemment.

## Les bases

Le calcul tient en une soustraction :

1. on part du **flux de trésorerie d'exploitation** : le bénéfice, corrigé de ce qui ne se traduit par aucun mouvement d'argent (amortissements, provisions) et de la variation du besoin en fonds de roulement (stocks, créances clients, dettes fournisseurs) ;
2. on retranche les **dépenses d'investissement** (en anglais *capital expenditures*, ou *capex*).

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**, quel que soit le mouvement du cours entre-temps.
:::

#### Deux tracés utiles

- **« Palier »** rend visible ce fonctionnement par marches ;
- **« Aire »** remplit la surface jusqu'à zéro, ce qui fait ressortir les périodes où le flux passe [en négatif]{.down}.

#### Le mode « Variation sur 1 an »

La courbe montre l'évolution en pourcentage par rapport à la publication d'au moins un an plus tôt, ce qui neutralise la saisonnalité.

Une publication dont la référence d'un an plus tôt était nulle ou négative n'a pas de variation : un pourcentage calculé depuis une base négative n'aurait pas de sens. Pour une mesure qui passe souvent sous zéro comme celle-ci, la variation précédente reste alors affichée plus longtemps.

## Ce qu'il faut rechercher

### Une trajectoire régulière sur plusieurs années

Ce qui compte est moins le niveau d'un trimestre que **la trajectoire sur plusieurs années**, et sa régularité. Un flux qui progresse régulièrement signale une entreprise dont l'activité [finance d'elle-même]{.up} sa croissance, ses dividendes et ses rachats d'actions.

Un flux très heurté, qui alterne trimestres positifs et négatifs, se lit mieux sur plusieurs années d'un coup d'œil, ou en mode « Variation sur 1 an ».

### L'écart avec le bénéfice net

Sur la durée, bénéfice et flux de trésorerie devraient évoluer dans le même sens et rester du même ordre de grandeur. On préfère souvent le flux au bénéfice parce qu'il est **plus difficile à habiller** : le résultat comptable dépend de choix d'amortissement et de provisions, la trésorerie beaucoup moins.

:::columns
:::down Bénéfice en hausse, flux à plat
Un signal à creuser : créances clients qui gonflent, stocks qui s'accumulent, ou résultat porté par des éléments sans contrepartie en argent.
:::
|||
:::up Flux durablement au-dessus
Le plus souvent, de lourds amortissements sur des investissements passés : ils pèsent sur le bénéfice sans sortir d'argent.
:::
:::

### Un flux négatif : croissance ou difficulté ?

Un flux négatif n'est pas un mauvais signe en soi : une entreprise en forte croissance investit plus qu'elle n'encaisse, **par construction**. Si le chiffre d'affaires progresse vivement en parallèle, le flux négatif finance probablement cette croissance.

C'est le flux négatif [sans croissance]{.down} qui pose question, surtout s'il dure et que l'entreprise doit s'endetter ou émettre des actions pour le combler. Le ratio dette / capitaux propres le montre alors en hausse.

### Le flux face au cours

Les investisseurs rapportent souvent le flux à la valeur boursière de l'entreprise : c'est le *rendement du flux de trésorerie disponible*. Sur le graphique, la comparaison se fait à l'œil :

- un cours qui monte bien plus vite que le flux : l'action se paie de plus en plus cher pour chaque unité d'argent encaissée ;
- un cours qui baisse alors que le flux progresse : une décote possible.

## Résumé

:::note À retenir
Le flux de trésorerie disponible mesure l'argent que l'entreprise **dégage réellement**, une fois son outil de production financé. Il complète le bénéfice net, plus sensible aux choix comptables, et se lit sur plusieurs années plutôt que trimestre par trimestre.
:::

On le rapproche utilement :

- du **bénéfice net** : la qualité du résultat ;
- du **chiffre d'affaires** : un flux négatif finance-t-il de la croissance ?
- du **ratio dette / capitaux propres** : l'entreprise s'endette-t-elle pour combler un flux négatif ?

## Ce qu'il ne dit pas

:::warn Pas une mesure normalisée
Selon la source, les intérêts versés, les loyers des contrats de location ou les acquisitions sont traités différemment. Pour comparer deux entreprises, il faut des chiffres venant de la même source.
:::

Les dépenses d'investissement dépendent en partie de la direction : les couper fait bondir le flux d'un trimestre, **au détriment de l'avenir**. Et un trimestre isolé peut tromper, déformé par un gros encaissement client, un impôt payé en décalé ou une variation de stocks.

Enfin, il ne dit rien du prix : un excellent flux de trésorerie peut être déjà largement payé dans le cours.`,

  netIncome: `**Le bénéfice net est ce qui reste à l'entreprise après toutes ses charges, tous ses intérêts et tous ses impôts.**

C'est la dernière ligne du compte de résultat, d'où son surnom anglais de *bottom line*. Quand il est négatif, on parle de [perte nette]{.down}.

Il mesure la rentabilité finale de l'entreprise sur la période : ce qui revient à ses actionnaires, et qui peut leur être distribué en dividendes ou conservé pour financer l'avenir. C'est aussi le point de départ des mesures les plus suivies par le marché : le bénéfice par action, et à travers lui le PER.

## Histoire

La notion de résultat est aussi ancienne que la comptabilité en partie double, décrite par le moine italien **Luca Pacioli** en 1494 : solder les comptes de produits et de charges fait apparaître le gain ou la perte de la période.

Ce qui a changé depuis, c'est la normalisation :

- au XXe siècle, l'obligation de publier des comptes audités pour les sociétés cotées (aux États-Unis avec les lois boursières de 1933 et 1934) ;
- puis les normes comptables nationales, et enfin internationales : les normes IFRS, obligatoires pour les comptes consolidés des sociétés cotées européennes depuis 2005.

Elles n'ont pas pour autant effacé toutes les différences : normes américaines et internationales divergent encore sur plusieurs points.

## Les bases

Le compte de résultat se lit de haut en bas :

1. on part du **chiffre d'affaires** ;
2. on retire le **coût des ventes** : on obtient la marge brute ;
3. puis les frais commerciaux, administratifs et de recherche : le **résultat d'exploitation** ;
4. puis le coût de la dette et les autres éléments financiers ;
5. enfin l'**impôt sur les sociétés**. Ce qui reste est le bénéfice net.

Dans les comptes d'un groupe, le chiffre suivi est en général la part qui revient aux actionnaires de la société mère, sans celle des actionnaires minoritaires des filiales.

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**.
:::

Comme il couvre une période, il se compare au **même trimestre de l'année précédente** plutôt qu'au précédent, à cause de la saisonnalité de nombreuses activités.

Le mode **« Variation sur 1 an »** fait justement cette comparaison : chaque publication est rapportée à celle d'au moins un an plus tôt, en pourcentage. Une publication dont la référence était une perte, ou un bénéfice nul, n'a pas de variation : un retour aux bénéfices n'a pas de taux de croissance qui ait un sens.

## Ce qu'il faut rechercher

### Une progression régulière

La trajectoire prime sur le niveau absolu : un bénéfice qui progresse régulièrement, année après année, raconte quelque chose qu'un trimestre isolé ne dit pas.

La régularité compte autant que la pente : un bénéfice qui monte par à-coups est plus difficile à prévoir, et le marché le paie en général moins cher.

### Bénéfice et chiffre d'affaires

Rapporté au **chiffre d'affaires** de la même période, il donne la marge nette, qui dit si la croissance se traduit en profit.

:::columns
:::up Bénéfice plus rapide que les ventes
Un effet de levier : les coûts fixes sont déjà couverts, et chaque vente supplémentaire rapporte davantage.
:::
|||
:::down Ventes en hausse, bénéfice à plat
Une croissance qui coûte cher : baisse des prix, hausse des coûts, ou investissements commerciaux lourds.
:::
:::

### Un saut isolé

Un bond ou un effondrement sur un seul trimestre, sans mouvement comparable du chiffre d'affaires, vient souvent d'un **élément exceptionnel** : plus-value de cession, dépréciation d'actifs, litige, changement fiscal.

Le trimestre suivant dit en général s'il s'agissait d'un accident : si la courbe revient sur sa tendance, l'activité n'a probablement pas changé.

### Bénéfice et cours

Sur longue période, le cours d'une action suit ses bénéfices. Quand les deux divergent, c'est le PER qui bouge :

- un cours qui grimpe pendant que le bénéfice stagne : le marché paie plus cher chaque unité de bénéfice, sur l'espoir d'une croissance à venir ;
- un cours qui baisse pendant que le bénéfice progresse : le PER se comprime, ce qui peut annoncer une décote ou des doutes sur la suite.

## Résumé

:::note À retenir
Le bénéfice net est la **mesure finale de la rentabilité** : ce qui reste aux actionnaires une fois tout payé. Il se lit dans la durée et en comparaison, au même trimestre de l'année précédente.
:::

On le rapproche :

- du **chiffre d'affaires** et de la **marge nette** : la croissance est-elle rentable ?
- du **flux de trésorerie disponible** : le bénéfice se traduit-il en argent ?
- du **bénéfice par action** : que revient-il à chaque action ?

## Ce qu'il ne dit pas

:::warn Un agrégat comptable
Une cession d'actif, une dépréciation ou un changement de régime fiscal peuvent le faire bondir ou s'effondrer **sans que l'activité ait changé**.
:::

Il dépend aussi de choix comptables (durées d'amortissement, provisions) et ne dit rien de l'argent réellement encaissé. C'est précisément pourquoi on le regarde à côté du *flux de trésorerie disponible*.

Son montant brut ne dit rien de la rentabilité relative : il faut le rapporter au chiffre d'affaires (la marge nette) ou au nombre d'actions (le bénéfice par action). Et deux entreprises qui suivent des normes comptables différentes ne sont pas parfaitement comparables.`,

  totalRevenue: `**Le chiffre d'affaires est le montant total que l'entreprise a facturé à ses clients sur la période, avant toute charge.**

C'est la première ligne du compte de résultat (la *top line* des Anglo-Saxons), et la mesure la plus directe de la taille de l'activité.

:::note L'idée clé
Il dit **combien l'entreprise vend**, pas combien elle gagne. Sa croissance est pourtant le premier moteur des bénéfices à long terme : on peut améliorer une marge un temps en réduisant les coûts, mais pas indéfiniment.
:::

C'est la mesure qu'on regarde en premier pour une entreprise jeune, qui ne gagne pas encore d'argent.

## Histoire

Compter les ventes est la plus ancienne des pratiques comptables. La difficulté moderne est de savoir **quand** une vente compte : à la commande, à la livraison, à la facture, à l'encaissement ? Pour un abonnement de trois ans, un chantier qui dure, ou un logiciel vendu avec sa maintenance, la réponse change tout.

Parce que c'est l'une des lignes les plus souvent corrigées, et parfois manipulées, les normalisateurs américain et international ont élaboré une norme commune (IFRS 15 et son équivalent américain ASC 606), publiée en 2014 et appliquée depuis 2018 : le chiffre d'affaires est reconnu au fur et à mesure que l'entreprise remplit ses engagements envers son client.

## Les bases

Le chiffre d'affaires additionne les ventes de biens et de services de la période :

- **déduction faite** des remises, rabais et retours ;
- **hors taxes** collectées pour le compte de l'État, comme la TVA.

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. Le tracé « Aire », qui remplit la surface jusqu'à zéro, se prête bien à ce montant.
:::

Beaucoup d'activités sont saisonnières (le commerce et ses fêtes de fin d'année, le tourisme et son été) : un trimestre se compare au **même trimestre de l'année précédente**, pas au précédent.

C'est exactement ce que fait le mode **« Variation sur 1 an »**, qui trace la croissance en pourcentage par rapport à la publication d'au moins un an plus tôt. Pour cette mesure, c'est souvent le mode le plus parlant.

## Ce qu'il faut rechercher

### Le rythme de croissance

Ce qu'on regarde, c'est sa **croissance**, d'une période à la même période de l'année précédente. Au-delà du niveau, c'est l'[accélération]{.up} ou le [ralentissement]{.down} qui compte.

Pour une valeur de croissance, un chiffre d'affaires qui progresse encore mais de moins en moins vite pèse souvent sur le cours : le prix payé reposait sur le rythme passé.

### Croissance et rentabilité

Comparé au *bénéfice net*, il dit si l'entreprise grandit en gagnant de l'argent ou en en perdant.

:::columns
:::up Ventes et bénéfices ensemble
Une croissance saine : l'activité grandit et le profit suit.
:::
|||
:::down Ventes en hausse, marge en chute
Une entreprise qui achète sa croissance, par des prix cassés ou des dépenses commerciales massives.
:::
:::

### Une rupture de série

Un palier brutal, à la hausse comme à la baisse, vient souvent d'un **changement de périmètre** : une acquisition ajoute d'un coup le chiffre d'affaires de la société achetée, une cession le retire. Les variations de change jouent aussi pour une entreprise qui vend à l'étranger.

Les entreprises publient pour cela une croissance « organique » ou « à périmètre et change constants », que ce chiffre brut ne montre pas.

### Le cours face aux ventes

Pour une entreprise qui ne fait pas encore de bénéfice, les investisseurs rapportent la valeur boursière au chiffre d'affaires (le ratio cours / ventes).

Sur le graphique, un cours qui monte bien plus vite que les ventes signifie que le marché paie de plus en plus cher chaque unité de chiffre d'affaires : il anticipe des marges futures que les chiffres ne montrent pas encore.

## Résumé

:::note À retenir
Le chiffre d'affaires mesure la **taille de l'activité** et, surtout par sa croissance, sa **dynamique**. Il se lit en variation sur un an, pour écarter la saisonnalité, et en distinguant la croissance propre de celle achetée par acquisition.
:::

Il ne prend son sens qu'avec une mesure de rentabilité : la **marge brute** et la **marge nette**, le **bénéfice net** et le **flux de trésorerie disponible**.

## Ce qu'il ne dit pas

:::warn L'erreur classique
Lire un chiffre d'affaires en forte hausse comme une bonne nouvelle sans regarder la rentabilité : avec une marge qui s'effondre, il décrit une entreprise qui **achète sa croissance**.
:::

Son niveau ne se compare pas d'un secteur à l'autre : un distributeur affiche un chiffre d'affaires énorme pour des marges minces, un éditeur de logiciels l'inverse.

La manière de le compter varie aussi : une place de marché peut enregistrer le montant total des ventes réalisées sur sa plateforme, ou seulement sa commission, selon qu'elle est considérée comme le vendeur ou comme un simple intermédiaire. Et le chiffre brut mêle croissance propre, acquisitions et effets de change.`,

  netMargin: `**La marge nette est la part du chiffre d'affaires qui finit en bénéfice net.**

Elle s'exprime en pourcentage : bénéfice net divisé par chiffre d'affaires, multiplié par 100. Une marge nette de [12 %]{.accent} signifie que sur 100 euros de ventes, 12 restent à l'entreprise une fois toutes ses charges, ses intérêts et ses impôts payés.

:::note L'idée clé
Elle dit **combien l'entreprise garde de ce qu'elle facture**, ce qu'aucun des deux nombres ne dit seul. Parce que c'est un rapport, elle ne dépend pas de la taille : elle compare une petite société à un géant du même secteur, ou une entreprise à elle-même dix ans plus tôt.
:::

## Histoire

L'analyse par ratios s'est développée au début du XXe siècle, chez les banquiers qui évaluaient leurs emprunteurs et chez les dirigeants des grandes entreprises industrielles.

La marge nette y tient une place centrale depuis la **formule DuPont**, mise au point dans les années 1910 par **Donaldson Brown** au sein du groupe chimique DuPont. Elle décompose la rentabilité des capitaux investis en deux leviers :

1. la **marge** réalisée sur chaque vente ;
2. la **rotation des actifs** : le chiffre d'affaires produit par chaque unité de capital.

Étendue plus tard à la rentabilité des capitaux propres avec un troisième levier, l'endettement, cette décomposition reste un classique de l'analyse financière.

## Les bases

La marge nette se calcule sur une même période, à partir du bénéfice net et du chiffre d'affaires de cette période. Elle est [négative]{.down} quand l'entreprise perd de l'argent.

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. En format automatique, elle s'écrit en pourcentage à une décimale.
:::

:::warn « Variation sur 1 an » : une variation relative
La courbe montre la variation **relative** de la marge, pas un écart en points. Une marge passée de 10 % à 12 % en un an s'affiche à **+20 %**, et non à +2 points. Une publication dont la marge d'un an plus tôt était nulle ou négative n'a pas de variation.
:::

## Ce qu'il faut rechercher

### Le niveau, comparé au secteur

Elle n'a de sens que comparée : à l'historique de la même entreprise, et aux concurrents du même secteur.

Une marge nette de 5 % est excellente dans la grande distribution, qui vit de volumes énormes et de marges minces, et décevante pour un éditeur de logiciels, dont chaque licence supplémentaire ne coûte presque rien à produire.

### Expansion ou érosion

La tendance dit souvent plus que le niveau.

:::columns
:::up Une marge qui s'élargit
Année après année, elle signale un pouvoir de fixation des prix, des économies d'échelle ou une meilleure maîtrise des coûts.
:::
|||
:::down Une marge qui s'érode
Elle trahit une concurrence plus vive, des coûts qui montent plus vite que les prix, ou une activité qui se banalise.
:::
:::

Ces mouvements se voient souvent dans la marge **avant** de se voir dans le chiffre d'affaires.

### Marge et chiffre d'affaires ensemble

Les deux se lisent ensemble :

- des ventes et une marge qui progressent en même temps : [le meilleur des cas]{.up}, l'entreprise grandit et gagne davantage sur chaque vente ;
- des ventes en hausse avec une marge en baisse : [une croissance achetée]{.down} ;
- une marge qui s'améliore pendant que le chiffre d'affaires recule : le plus souvent des coupes dans les coûts, un effet réel mais qui a une limite.

### L'écart avec la marge brute

La différence entre la marge brute et la marge nette mesure tout ce qui pèse entre le produit et le résultat final : frais de structure, recherche, dépenses commerciales, intérêts et impôts.

Une marge brute stable avec une marge nette qui baisse situe le problème **en aval du produit** : frais généraux qui dérivent, dette plus coûteuse, fiscalité moins favorable.

## Résumé

:::note À retenir
La marge nette dit **quelle part de chaque vente devient du bénéfice**. Elle se compare à l'historique de l'entreprise et à son secteur, jamais d'un secteur à l'autre, et sa tendance compte souvent plus que son niveau.
:::

On la lit avec :

- le **chiffre d'affaires** : la croissance est-elle rentable ?
- la **marge brute** : où se perd la rentabilité ?
- le **bénéfice net**, dont elle hérite les forces et les faiblesses.

## Ce qu'il ne dit pas

Elle hérite de toutes les fragilités du bénéfice net : un élément exceptionnel ou un changement fiscal la déforme sur un trimestre.

Elle dépend aussi du **financement** : deux entreprises aux activités identiques, l'une très endettée et l'autre non, n'ont pas la même marge nette, à cause des intérêts.

Elle ne dit rien du capital nécessaire pour la dégager : une marge élevée obtenue avec des usines très coûteuses peut rapporter moins, au regard des sommes investies, qu'une marge modeste dans une activité légère. Et elle ne dit rien de la taille : une marge de 30 % sur un petit chiffre d'affaires reste un petit bénéfice.`,

  grossMargin: `**La marge brute est la part du chiffre d'affaires qui reste une fois payé le seul coût de ce qui a été vendu.**

Elle s'exprime en pourcentage : chiffre d'affaires moins coût des ventes, divisé par le chiffre d'affaires, multiplié par 100. Elle se mesure **avant** les frais de structure, la recherche, le commercial, les intérêts et l'impôt.

C'est le premier étage de la rentabilité : l'argent que dégage le produit lui-même, et qui doit ensuite financer tout le reste.

:::note L'idée clé
C'est la mesure du **pouvoir de fixation des prix** : une marge brute élevée et stable signale une entreprise qui peut facturer bien au-dessus de son coût de revient sans perdre ses clients, grâce à une marque, une technologie ou une position difficile à concurrencer.
:::

## Histoire

Distinguer le coût de production des autres dépenses vient de la comptabilité de coûts (la comptabilité analytique), qui s'est développée avec l'industrialisation au XIXe et au début du XXe siècle, quand les industriels ont voulu connaître le coût de revient de chaque produit pour fixer leurs prix. Dans le commerce, raisonner sur l'écart entre prix d'achat et prix de vente est bien plus ancien encore.

La marge brute n'apparaît pas dans tous les comptes de résultat. Les normes internationales autorisent deux présentations :

:::columns
#### Par fonction
Courante chez les entreprises américaines : elle isole le coût des ventes et fait donc apparaître la marge brute.
|||
#### Par nature
Achats, salaires, amortissements… Traditionnelle dans le plan comptable français, elle ne la montre pas directement.
:::

## Les bases

Le coût des ventes regroupe ce qu'il a fallu dépenser pour produire ou acheter ce qui a été vendu. Le détail varie d'une entreprise à l'autre :

- pour un **industriel** : matières premières, main-d'œuvre de production, énergie, et souvent l'amortissement des machines ;
- pour un **distributeur** : le prix d'achat des marchandises ;
- pour un **éditeur de logiciels** : l'hébergement et le support.

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. En format automatique, elle s'écrit en pourcentage à une décimale.
:::

:::warn « Variation sur 1 an » : une variation relative
La courbe montre la variation **relative** de la marge, pas un écart en points : une marge passée de 40 % à 44 % s'affiche à **+10 %**, et non à +4 points. Une publication dont la marge d'un an plus tôt était nulle ou négative n'a pas de variation.
:::

## Ce qu'il faut rechercher

### Le niveau, signature du modèle économique

Le niveau de marge brute dit beaucoup du métier. Un éditeur de logiciels dépasse souvent **70 %**, parce qu'une copie de plus ne coûte presque rien ; un distributeur ou un industriel de produits courants se situe bien plus bas.

La comparaison n'a donc de sens qu'entre entreprises du même secteur, et avec l'historique de l'entreprise elle-même.

### La stabilité, signe d'un pouvoir de prix

Observez la marge brute quand les coûts montent (matières premières, énergie, salaires).

:::columns
:::up Une marge qui tient
L'entreprise répercute ses hausses de coûts sur ses clients : elle fixe ses prix.
:::
|||
:::down Une marge qui plonge
À chaque hausse des coûts, elle trahit l'inverse : l'entreprise subit ses prix plus qu'elle ne les fixe.
:::
:::

### Une érosion progressive

Une marge brute qui recule lentement, trimestre après trimestre, est souvent [un signal précoce]{.warn} : concurrence plus vive, guerre des prix, produits phares qui vieillissent, ou ventes qui glissent vers des produits moins rentables.

Elle annonce fréquemment une baisse de la marge nette à venir.

### L'écart avec la marge nette

Elle est **plus stable et plus comparable** que la marge nette, parce qu'elle échappe aux choix de financement et de fiscalité.

L'écart entre les deux mesure le poids de la structure : une marge brute élevée avec une marge nette faible signale des frais de recherche, de marketing ou d'administration très lourds. Reste à savoir s'il s'agit d'investissements qui seront amortis par la croissance, ou d'un fardeau durable.

## Résumé

:::note À retenir
La marge brute mesure **ce que rapporte le produit lui-même**, avant les frais de l'entreprise. Élevée et stable, elle signale un pouvoir de prix ; en érosion, elle annonce souvent des difficultés avant les autres mesures.
:::

Elle se compare à l'historique de l'entreprise et à son secteur, et se lit avec la **marge nette** (ce qui reste au bout du compte), le **chiffre d'affaires** et le **bénéfice net**.

## Ce qu'il ne dit pas

:::warn Le produit, pas l'entreprise
Une marge brute confortable peut coexister avec une **perte nette**, si la structure de coûts en aval est trop lourde.
:::

Sa comparabilité est limitée, même dans un secteur : selon les entreprises, l'amortissement des équipements, la logistique ou les frais d'expédition sont comptés dans le coût des ventes, ou non.

Elle n'est pas publiée telle quelle par une entreprise qui présente ses comptes par nature (le chiffre fourni est alors reconstitué, ou absent), et n'a guère de sens pour une banque ou un assureur, qui n'ont pas de coût des ventes au sens habituel.`,

  peRatio: `**Le PER (price earnings ratio, ou ratio cours / bénéfice) est le cours d'une action divisé par le bénéfice par action.**

Il répond à une question simple : *combien d'années de bénéfices actuels le marché est-il prêt à payer ?* Un PER de [20]{.accent} signifie qu'on paie l'action 20 fois ce qu'elle a rapporté sur un an. Le calcul revient au même à l'échelle de l'entreprise : sa valeur en Bourse divisée par son bénéfice net.

:::note L'idée clé
C'est le multiple de valorisation le plus utilisé. Son inverse, le **rendement bénéficiaire** (5 % pour un PER de 20), se compare au rendement d'une obligation : c'est ce que rapporterait l'action si le bénéfice restait stable et revenait entièrement à l'actionnaire.
:::

## Histoire

L'idée d'évaluer une affaire en multiple de ses bénéfices est ancienne, mais ce sont **Benjamin Graham et David Dodd** qui l'ont installée au cœur de l'analyse financière, dans *Security Analysis* (1934).

Ils mettaient en garde contre le fait de payer un multiple d'une seule bonne année, et recommandaient de raisonner sur un bénéfice moyen de plusieurs années pour lisser les cycles. Dans *The Intelligent Investor*, Graham fixe à l'investisseur prudent un plafond de l'ordre de 15 fois le bénéfice moyen des dernières années.

L'économiste **Robert Shiller** a repris cette idée avec son PER corrigé du cycle (le *CAPE*), calculé sur dix ans de bénéfices corrigés de l'inflation et devenu une mesure classique de la cherté d'un marché entier.

## Les bases

Le numérateur est le cours de l'action, le dénominateur le bénéfice par action. Deux variantes coexistent, qui ne se mélangent pas :

:::columns
#### PER historique
Calculé sur le bénéfice des douze derniers mois publiés.
|||
#### PER prospectif
Calculé sur le bénéfice que les analystes attendent pour les douze mois à venir.
:::

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. En format automatique, il s'écrit avec deux décimales.
:::

[Une différence importante avec le PER des sites boursiers]{.warn}, qui bouge chaque jour avec le cours : ici, la courbe ne change qu'aux dates fournies, même si le cours a beaucoup varié entre-temps.

En mode **« Variation sur 1 an »**, la courbe montre l'évolution du multiple lui-même : +25 % signifie que le marché paie chaque unité de bénéfice 25 % plus cher qu'un an plus tôt. Une publication sans PER positif un an plus tôt n'a pas de variation.

## Ce qu'il faut rechercher

### Le PER face à son propre historique

Il ne se lit que par comparaison, et d'abord à l'historique du titre lui-même.

- **Au plus haut** de sa fourchette des dix dernières années : des attentes élevées, qui laissent peu de place à la déception.
- **Au plus bas** : une décote, ou une dégradation des perspectives que le marché a déjà intégrée.

### Le PER face au secteur

Un PER élevé signale des **attentes de croissance** ; un PER bas, soit une décote, soit des doutes.

Les niveaux « normaux » diffèrent fortement d'un secteur à l'autre : une entreprise technologique en forte croissance se paie couramment bien plus cher qu'une banque ou un fournisseur d'électricité. La comparaison n'a de sens qu'entre entreprises comparables.

### Le cours monte : bénéfices ou multiple ?

Le cours est le produit du PER et du bénéfice par action. Quand le cours monte, deux histoires sont possibles :

:::columns
:::up Le bénéfice monte
Le bénéfice par action progresse au même rythme et le PER reste stable : la hausse est **portée par les résultats**.
:::
|||
:::warn Le PER monte
Le marché paie plus cher les mêmes bénéfices : il anticipe une accélération, **ou s'emballe**.
:::
:::

Ajouter le bénéfice par action au graphique permet de faire la part des deux.

### Le PER et la croissance

Un PER élevé ne se justifie que par une croissance future des bénéfices. Pour relier les deux, les investisseurs utilisent le ratio **PEG** (le PER divisé par le taux de croissance attendu du bénéfice), popularisé par **Peter Lynch**.

Un PEG proche de 1 désigne un prix en ligne avec la croissance ; un PEG nettement supérieur, une croissance chèrement payée.

## Résumé

:::note À retenir
Le PER dit **combien le marché paie chaque unité de bénéfice**. Il se compare à l'historique du titre et à son secteur, jamais dans l'absolu, et se lit toujours avec le **bénéfice par action**, qui dit si la variation du cours vient des résultats ou du multiple.
:::

Le **bénéfice net**, la **marge nette** et le **flux de trésorerie disponible** disent si les bénéfices qui servent de base au calcul sont solides.

## Ce qu'il ne dit pas

Quatre pièges classiques :

1. **le bénéfice peut être proche de zéro**, et le ratio explose sans que cela signifie quoi que ce soit ;
2. **un bénéfice négatif** ne donne pas de PER du tout ;
3. un PER bas est souvent bas **pour une raison** : c'est le piège dit de la *value trap* ;
4. pour une entreprise **cyclique**, le PER est au plus bas au sommet du cycle, quand les bénéfices sont exceptionnels, et au plus haut au creux.

:::warn L'erreur classique
Acheter une valeur cyclique parce que son PER est bas : c'est souvent acheter **au sommet du cycle**, juste avant que les bénéfices ne retombent.
:::

Il hérite aussi des fragilités du bénéfice net (un élément exceptionnel suffit à le déformer) et ignore la dette : deux entreprises au même PER, l'une sans dette et l'autre lourdement endettée, ne sont pas aussi chères l'une que l'autre.`,

  eps: `**Le bénéfice par action (BPA, en anglais EPS pour *earnings per share*) est le bénéfice net divisé par le nombre d'actions en circulation.**

C'est la part du résultat qui revient à une action : il ramène le bénéfice de l'entreprise à l'échelle de l'actionnaire.

:::note L'idée clé
C'est la mesure que les analystes prévoient et que le marché sanctionne, et **le pont entre les résultats et le cours** : le cours est le produit du bénéfice par action et du PER.
:::

## Histoire

Les analystes raisonnent par action depuis longtemps : Graham et Dodd le faisaient déjà dans *Security Analysis* (1934).

La publication du bénéfice par action est devenue obligatoire aux États-Unis en 1969 (avis APB n° 15), qui imposait de le faire figurer au compte de résultat. La norme américaine FAS 128 (1997) puis la norme internationale IAS 33 ont fixé la règle actuelle : publier deux chiffres, le **BPA de base** et le **BPA dilué**.

## Les bases

**Au numérateur**, le bénéfice net qui revient aux actionnaires ordinaires (après les dividendes dus aux actions de préférence, s'il y en a).

**Au dénominateur**, le *nombre moyen* d'actions en circulation sur la période, pas le nombre à la date de clôture : une augmentation de capital en cours d'année ne compte que pour la durée où les nouvelles actions ont existé.

:::columns
#### BPA de base
Le calcul ci-dessus, sur les seules actions existantes.
|||
#### BPA dilué
Ajoute au dénominateur les actions qui pourraient être créées : options des salariés, actions gratuites, obligations convertibles. Il est donc inférieur ou égal au BPA de base, et c'est en général celui que le marché suit.
:::

Lequel des deux est tracé dépend de la source des données.

:::note Un chiffre publié, pas calculé
Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication, souvent chaque trimestre. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. En format automatique, il s'écrit en dollars, avec deux décimales.
:::

Le mode **« Variation sur 1 an »** trace son taux de croissance par rapport à la publication d'au moins un an plus tôt, ce qui écarte la saisonnalité. Une publication dont la référence était une perte ou un bénéfice nul n'a pas de variation.

## Ce qu'il faut rechercher

### Une progression régulière

Sa **progression** dans le temps est ce qui compte. Un bénéfice par action qui croît régulièrement, année après année, est ce que recherchent la plupart des investisseurs de long terme : sur la durée, le cours finit en général par suivre.

Les entreprises qui y parviennent dans tous les contextes sont rares, et le marché les paie cher.

### La publication face au consensus

Avant chaque publication, les analystes publient leurs prévisions ; leur moyenne forme le *consensus*. Un résultat [au-dessus]{.up} ou [en dessous]{.down} du consensus déplace souvent le cours bien plus que le chiffre lui-même ne le justifierait.

Le graphique ne montre pas le consensus, mais il montre la réaction : regardez les bougies autour de **la marche du palier**, le jour de la publication.

### Bénéfice par action et bénéfice net

Comparez sa croissance à celle du bénéfice net :

:::columns
:::up Il progresse plus vite
Le nombre d'actions diminue : l'entreprise **rachète ses actions**.
:::
|||
:::down Il progresse moins vite
Le nombre d'actions augmente (augmentation de capital, rémunération en actions, acquisition payée en titres) : chaque actionnaire voit sa part **se diluer**.
:::
:::

### Bénéfice par action et cours

Puisque le cours est le produit du bénéfice par action et du PER, superposer les deux courbes montre d'où vient un mouvement du cours.

Un cours qui suit le bénéfice par action est porté par les résultats ; un cours qui s'en écarte durablement traduit un changement du PER, donc de l'opinion du marché.

## Résumé

:::note À retenir
Le bénéfice par action ramène le résultat **à l'échelle d'une action**. Sa progression régulière est ce que le marché récompense, et l'écart avec le consensus ce qu'il sanctionne le jour de la publication.
:::

On le lit avec :

- le **PER** : le prix payé pour ce bénéfice ;
- le **bénéfice net** : la croissance vient-elle de l'activité ou des rachats d'actions ?
- le **flux de trésorerie disponible** : le bénéfice est-il encaissé ?

## Ce qu'il ne dit pas

:::warn Une hausse sans gain
Il peut progresser **sans que l'entreprise gagne davantage** : un rachat d'actions réduit le dénominateur, et le bénéfice par action monte mécaniquement.
:::

Il hérite aussi de toutes les fragilités du bénéfice net, éléments exceptionnels compris. Beaucoup d'entreprises mettent en avant un bénéfice par action « ajusté », hors éléments qu'elles jugent non récurrents, qui peut différer sensiblement du chiffre comptable.

Son niveau absolu ne se compare pas d'une entreprise à l'autre : il dépend du nombre d'actions, un choix sans rapport avec la rentabilité. Une division de l'action (une action remplacée par plusieurs) le divise d'autant ; les sources retraitent en général l'historique, mais une marche brutale à cette date mérite vérification.`,

  debtToEquity: `**Le ratio dette / capitaux propres (ou ratio d'endettement, en anglais *debt to equity*) compare ce que l'entreprise doit à ses créanciers à ce qui appartient à ses actionnaires.**

Il dit combien l'entreprise a emprunté pour chaque euro de fonds propres : à [1]{.accent}, elle a autant de dette que de capitaux propres ; à [0,5]{.accent}, cinquante centimes de dette par euro de capitaux propres.

:::note L'idée clé
C'est une mesure de **levier** et de **fragilité**. La dette amplifie : dans les bonnes années, elle [augmente la rentabilité]{.up} des capitaux propres ; dans les mauvaises, elle [amplifie les pertes]{.down}, et les intérêts restent dus quoi qu'il arrive.
:::

Plus le ratio est élevé, plus l'entreprise dépend de ses créanciers, et plus une hausse des taux ou un trou d'air pèse lourd.

## Histoire

Les ratios d'endettement font partie des plus anciens outils de l'analyse de crédit : les banquiers examinaient le bilan de leurs emprunteurs bien avant que l'analyse financière ne devienne une discipline, et l'analyse par ratios s'est structurée au début du XXe siècle autour de ce besoin.

La théorie est venue plus tard. En 1958, **Franco Modigliani et Merton Miller** ont montré que, dans un monde idéal sans impôts ni coûts de faillite, la valeur d'une entreprise ne dépend pas de la répartition de son financement entre dette et capitaux propres.

Les travaux qui ont suivi ont réintroduit ce que ce cadre écartait : les intérêts sont déductibles de l'impôt, ce qui favorise la dette, tandis que le risque de faillite en limite l'usage. Le bon niveau d'endettement est **un arbitrage entre les deux**.

## Les bases

- **Au numérateur**, la dette : le plus souvent les dettes financières, à court et à long terme (emprunts bancaires, obligations), parfois avec les dettes locatives ; certaines sources prennent la totalité des dettes du bilan.
- **Au dénominateur**, les capitaux propres comptables.

Depuis la norme IFRS 16 (2019), la plupart des contrats de location figurent au bilan comme des dettes, ce qui a relevé le ratio des entreprises qui louent beaucoup (distributeurs, compagnies aériennes…).

:::note Un chiffre publié, pas calculé
C'est une mesure **de bilan** : une photographie à la date de clôture, pas un flux sur la période. Le graphique ne calcule rien : le chiffre est **fourni par l'application**, à chaque date de publication. Entre deux publications, la dernière valeur connue est reportée sur chaque bougie : la courbe avance **en paliers**. En format automatique, il s'écrit avec deux décimales.
:::

[Vérifiez l'échelle avant de comparer]{.warn} : certaines sources l'expriment en pourcentage (150 pour une dette égale à 1,5 fois les capitaux propres).

En mode **« Variation sur 1 an »**, la courbe montre la variation relative du ratio par rapport à la publication d'au moins un an plus tôt. Une publication dont la référence était nulle ou négative (capitaux propres négatifs) n'a pas de variation.

## Ce qu'il faut rechercher

### Le niveau, comparé au secteur

Comme toutes les mesures de bilan, il se compare **au secteur**. Une entreprise d'infrastructure, un réseau d'électricité ou une foncière vivent normalement avec un endettement qui serait alarmant chez un éditeur de logiciels, parce que leurs revenus sont réguliers et leurs actifs durables.

Pour les banques et les assureurs, dont la dette est la matière première, le ratio n'a guère de sens : on les juge sur leurs ratios réglementaires.

### La tendance

Un ratio qui monte se lit selon sa cause :

- une **acquisition** financée par emprunt ;
- des **rachats d'actions** financés par la dette ;
- des **pertes** qui rongent les capitaux propres.

Les deux premières sont des choix, [la troisième une dégradation]{.down}. Un ratio qui baisse régulièrement décrit une entreprise qui se désendette, ce qui la rend plus résistante mais peut aussi signaler qu'elle manque de projets où investir.

### La dette face à la capacité de remboursement

Le ratio dit combien l'entreprise doit, pas si elle peut rembourser. Rapprochez-le du **flux de trésorerie disponible** :

:::columns
:::up Une dette couverte
Un endettement élevé couvert par une trésorerie abondante et régulière se supporte bien.
:::
|||
:::down Une dette fragile
Le même endettement avec un flux négatif est fragile, surtout quand les taux montent.
:::
:::

Les banquiers complètent d'ailleurs ce ratio par la dette nette rapportée au résultat d'exploitation avant amortissements.

### Des capitaux propres minuscules ou négatifs

Quand les capitaux propres approchent de zéro, le ratio s'envole ; quand ils deviennent négatifs, il change de signe et **perd son sens**.

Cela arrive après des pertes lourdes, mais aussi chez des entreprises très rentables qui ont racheté massivement leurs propres actions : un ratio extrême n'est donc pas toujours un signe de détresse, et se juge alors avec le flux de trésorerie et le bénéfice.

## Résumé

:::note À retenir
Le ratio dette / capitaux propres mesure **le levier financier** : l'ampleur de la dette au regard de ce qui appartient aux actionnaires. Il se compare au secteur et à l'historique de l'entreprise, et se lit avec sa cause.
:::

On le rapproche :

- du **flux de trésorerie disponible** : la capacité à rembourser ;
- du **bénéfice net** : la dette dope-t-elle la rentabilité ou creuse-t-elle les pertes ?
- de la **marge nette**, qui porte le poids des intérêts.

## Ce qu'il ne dit pas

:::warn L'ampleur, jamais la qualité
La dette n'est pas mauvaise en soi : empruntée à taux bas pour financer un investissement rentable, elle crée de la valeur. Le ratio ne montre ni l'échéance de la dette, ni son taux, ni sa devise, ni les engagements hors bilan.
:::

Il ignore la trésorerie : une entreprise qui a beaucoup de dette mais encore plus de liquidités est moins endettée qu'il n'y paraît, d'où l'usage de la *dette nette*.

Les capitaux propres sont une valeur comptable, souvent très éloignée de la valeur de marché, qui ignore une bonne part des actifs immatériels et baisse à chaque dépréciation. Enfin, la définition de la dette varie d'une source à l'autre.`,
};

/** La description d'un indicateur dans la langue de l'interface (`getIndicatorLanguage`) : le français ci-dessus, ou
 *  l'anglais d'indicatorDescriptions.en.ts (aussi pour l'espagnol, qui n'a pas encore sa traduction). Une entrée
 *  anglaise absente retombe sur le français. */
export function indicatorDescription(kind: IndicatorKind, language: IndicatorLanguage = getIndicatorLanguage()): string | undefined {
  if (language === "fr") return INDICATOR_DESCRIPTIONS[kind];
  return INDICATOR_DESCRIPTIONS_EN[kind] ?? INDICATOR_DESCRIPTIONS[kind];
}

/** `VOLUME_DESCRIPTION` dans la langue de l'interface. */
export function volumeDescription(language: IndicatorLanguage = getIndicatorLanguage()): string {
  return language === "fr" ? VOLUME_DESCRIPTION : VOLUME_DESCRIPTION_EN;
}
