import { readFiniteNumber } from '@/utils/poiDistance';

export function focusMapPoint(map, { center, floorNumber, buildingID }, { isCurrent = () => true, ...view } = {}) {
  if (!map || !center || !isCurrent()) return;

  const focus = () => {
    if (isCurrent()) map.easeTo?.({ ...view, center });
  };
  const floor = map.getCurrentFloorInfo?.();
  const currentNumber = readFiniteNumber(floor?.floorNumber ?? floor?.FLOOR_NUMBER ?? floor?.floor);
  const currentBuilding = floor?.buildingID ?? floor?.BUILDING_ID ?? floor?.buildingId;
  const sameBuilding = !buildingID || !currentBuilding || String(currentBuilding) === String(buildingID);

  if (!map.setFloor || floorNumber === null || (currentNumber === floorNumber && sameBuilding)) {
    focus();
    return;
  }

  map.setFloor(buildingID ? { buildingID, floor: floorNumber } : floorNumber, focus);
}
