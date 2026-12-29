function makeIcon(color = "gold") {
  return new L.Icon({
    // See https://github.com/pointhi/leaflet-color-markers
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });
}

// Drag vertically on the second tap to zoom around that tap with one hand.
function enableDoubleTapDragZoom(map) {
  const container = map.getContainer();
  let tap, touch;
  function finishTouch() {
    if (touch?.anchor) map._moveEnd(true).fire("viewreset");
    touch = null;
  }
  const events = {
    touchstart(e) {
      const previous = tap;
      tap = null;
      finishTouch();
      if (e.touches.length !== 1 || e.target.closest(".leaflet-interactive")) return;

      const point = map.mouseEventToContainerPoint(e.touches[0]);
      const second = previous && e.timeStamp - previous.time <= 300 && point.distanceTo(previous.point) <= 24;
      touch = {point, time: e.timeStamp, second, zoom: map.getZoom()};
    },
    touchmove(e) {
      if (!touch || e.touches.length !== 1) return;
      const {x, y} = map.mouseEventToContainerPoint(e.touches[0]).subtract(touch.point);
      if (!touch.anchor) {
        if (Math.abs(x) + Math.abs(y) < 3) return; // Leaflet's drag tolerance
        if (!touch.second || Math.abs(x) > Math.abs(y) || !Number.isFinite(touch.zoom)) {
          touch = null;
          return;
        }
        touch.anchor = map.containerPointToLatLng(touch.point);
        touch.offset = map.getSize().divideBy(2).subtract(touch.point);
        // Cancel Leaflet's pending pan, leaving dragging enabled for the next gesture.
        if (map.dragging.enabled()) {
          map.dragging.disable();
          map.dragging.enable();
        }
        // Follow Leaflet 1.9's pinch lifecycle. setView on every move would
        // discard the current tiles and trigger repeated layer requests.
        map._moveStart(true);
      }
      e.preventDefault();
      const zoom = map._limitZoom(touch.zoom - y / 100);
      if (zoom === map.getZoom()) return;
      // Project the original anchor to avoid accumulating pixel rounding on each move.
      const center = map.project(touch.anchor, zoom).add(touch.offset);
      map._move(map.unproject(center, zoom), zoom, {pinch: true, round: false});
    },
    touchend(e) {
      if (touch?.anchor) e.preventDefault();
      if (touch && !touch.second && e.timeStamp - touch.time <= 300) {
        tap = {point: touch.point, time: e.timeStamp};
      }
      finishTouch();
    },
    touchcancel() {
      tap = null;
      finishTouch();
    },
  };
  L.DomEvent.on(container, events);
  map.once("unload", () => L.DomEvent.off(container, events));
}

L.Map.addInitHook(function () {
  if (this.getContainer().id !== "mapid") return;
  this.options.zoomSnap = 0;
  enableDoubleTapDragZoom(this);
});
