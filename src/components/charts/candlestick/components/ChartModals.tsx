import { useMemo, useRef, useState } from "react";
import { DrawingEditModal } from "./DrawingEditModal";
import type { DrawingEditModalProps } from "./DrawingEditModal";
import { IndicatorModals } from "./IndicatorModals";
import type { IndicatorModalsProps } from "./IndicatorModals";
import { ChartSettingsModals } from "./ChartSettingsModals";
import type { ChartSettingsModalsProps } from "./ChartSettingsModals";
import { SymbolSearchModal } from "./SymbolSearchModal";
import type { SymbolSearchModalProps } from "./SymbolSearchModal";
import { AlertCreateModal } from "./AlertCreateModal";
import type { AlertCreateModalProps } from "./AlertCreateModal";
import { AlertListModal } from "./AlertListModal";
import type { AlertListModalProps } from "./AlertListModal";
import { CorrelationSetupModal } from "./CorrelationSetupModal";
import type { CorrelationSetupModalProps } from "./CorrelationSetupModal";
import { DrawingToolInfoModal } from "./DrawingToolInfoModal";
import type { DrawingToolInfoModalProps } from "./DrawingToolInfoModal";
import { IndicatorPickerPanel } from "./IndicatorPickerPanel";
import type { IndicatorPickerPrompts } from "./IndicatorModals";
import { INDICATOR_CATALOG, localizedIndicatorCatalog } from "../indicatorCatalog";
import { indicatorQueryMatch } from "../symbolSearchTabs";
import type { IndicatorKind } from "../interfaces/IndicatorKind.interface";

export type ChartModalsProps = DrawingEditModalProps &
  IndicatorModalsProps &
  ChartSettingsModalsProps &
  SymbolSearchModalProps &
  AlertCreateModalProps &
  AlertListModalProps &
  CorrelationSetupModalProps &
  DrawingToolInfoModalProps & {
    /** Onglet « Indicateurs » dans la fenêtre de recherche (le catalogue « Ajouter un indicateur »). */
    indicatorTabEnabled?: boolean;
    /** Voir `CandlestickChartProps.hiddenIndicatorKinds`. */
    hiddenIndicatorKinds?: IndicatorKind[];
    /** Voir `IndicatorPickerPanelProps.recentIndicatorIds` / `onIndicatorUsed`. */
    recentIndicatorIds?: string[];
    onIndicatorUsed?: (key: string) => void;
  };

/** Every modal `CandlestickChart` itself owns (drawing edit, indicator picker/manager/settings,
 *  chart/volume settings, symbol search, alert creation), grouped into one component purely to
 *  keep `CandlestickChart.tsx` under its own 1000-line cap — none of these already-independent
 *  modals actually share any state *through* this wrapper, it only exists so their (long,
 *  already-established) prop lists live in one place instead of inline in the main component. */
export function ChartModals(props: ChartModalsProps) {
  // Questions de l'onglet « Indicateurs » (doublon, suppression d'un script), rendues par IndicatorModals au-dessus de
  // la fenêtre de recherche.
  const [duplicatePrompt, setDuplicatePrompt] = useState<IndicatorPickerPrompts["duplicatePrompt"]>(null);
  const [scriptToDelete, setScriptToDelete] = useState<IndicatorPickerPrompts["scriptToDelete"]>(null);
  const prompts: IndicatorPickerPrompts = { duplicatePrompt, setDuplicatePrompt, scriptToDelete, setScriptToDelete };
  // Défilement de la liste des indicateurs, gardé d'un onglet à l'autre et d'une ouverture à l'autre.
  const indicatorScrollTopRef = useRef(0);
  const { customIndicators, scripts, communityIndicators, pickerTargetPane, addOnPane, hiddenIndicatorKinds } = props;
  // Noms qui font basculer la recherche sur « Indicateurs » : nom (langue de l'interface et nom de référence),
  // abréviation et identifiant de chaque indicateur proposé, indicateurs de l'application, scripts.
  const indicatorNames = useMemo(
    () => [
      ...INDICATOR_CATALOG.filter((e) => e.kind !== "tpo" && !hiddenIndicatorKinds?.includes(e.kind)).flatMap((e) => [e.label, e.shortLabel, e.kind]),
      ...localizedIndicatorCatalog()
        .filter((e) => e.kind !== "tpo" && !hiddenIndicatorKinds?.includes(e.kind))
        .flatMap((e) => [e.label, e.shortLabel]),
      ...(customIndicators ?? []).flatMap((d) => [d.label, d.shortLabel ?? ""]),
      ...scripts.map((s) => s.name),
      ...(communityIndicators ?? []).map((e) => e.label),
    ],
    [customIndicators, scripts, communityIndicators, hiddenIndicatorKinds]
  );
  const close = () => props.setSymbolSearchOpen(false);
  const indicatorTab = props.indicatorTabEnabled
    ? {
        match: (query: string) => indicatorQueryMatch(query, indicatorNames),
        ...(pickerTargetPane && addOnPane ? { targetPaneLabel: pickerTargetPane.label } : {}),
        render: ({ query, onPicked }: { query: string; onPicked: () => void }) => (
          <IndicatorPickerPanel
            onClose={close}
            searchQuery={query}
            onPicked={onPicked}
            scrollTopRef={indicatorScrollTopRef}
            setInfoKind={props.setInfoKind}
            setCodeTarget={props.codeViewer.setCodeTarget}
            showVolume={props.showVolume}
            setVolumePaneState={props.setVolumePaneState}
            addIndicator={props.addIndicator}
            indicators={props.indicators}
            commitIndicators={props.commitIndicators}
            customIndicators={customIndicators}
            symbolIsEquity={props.symbolIsEquity}
            addCustomIndicator={props.addCustomIndicator}
            communityIndicators={communityIndicators}
            hiddenIndicatorKinds={hiddenIndicatorKinds}
            addCommunityScript={props.addCommunityScript}
            scripts={scripts}
            scriptPlacements={props.scriptPlacements}
            runningScriptIds={props.runningScriptIds}
            toggleScriptEnabled={props.toggleScriptEnabled}
            openCorrelationSetup={props.openCorrelationSetup}
            favoriteIndicatorIds={props.favoriteIndicatorIds}
            toggleFavoriteIndicator={props.toggleFavoriteIndicator}
            recentIndicatorIds={props.recentIndicatorIds}
            onIndicatorUsed={props.onIndicatorUsed}
            onDeleteScript={props.onDeleteScript}
            onCreateStrategyFromIndicator={props.onCreateStrategyFromIndicator}
            onDuplicate={setDuplicatePrompt}
            onRequestDeleteScript={setScriptToDelete}
            targetPane={pickerTargetPane}
            addOnPane={addOnPane}
          />
        ),
      }
    : undefined;
  return (
    <>
      <DrawingEditModal {...props} />
      <IndicatorModals {...props} {...prompts} />
      <ChartSettingsModals {...props} />
      <SymbolSearchModal {...props} indicatorTab={indicatorTab} />
      <AlertCreateModal {...props} />
      <AlertListModal {...props} />
      <CorrelationSetupModal {...props} />
      <DrawingToolInfoModal {...props} />
    </>
  );
}
