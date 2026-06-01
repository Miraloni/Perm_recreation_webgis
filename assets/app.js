const map = L.map('map', {
  center: [58.0105, 56.2294],
  zoom: 11,
  zoomControl: false,
  attributionControl: true,
  minZoom: 10
});

L.control.zoom({ position: 'topright' }).addTo(map);
if (L.control.fullscreen) {
  L.control.fullscreen({ position: 'topright' }).addTo(map);
}
if (L.control.mousePosition) {
  L.control.mousePosition({ position: 'bottomright', separator: ' , ' }).addTo(map);
}
L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);
if (L.Control && L.Control.Measure) {
  new L.Control.Measure({
    position: 'topright',
    primaryLengthUnit: 'meters',
    secondaryLengthUnit: 'kilometers',
    primaryAreaUnit: 'sqmeters',
    secondaryAreaUnit: 'hectares'
  }).addTo(map);
}

const baseLayers = {
  'Carto Positron': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors, &copy; CARTO'
  }),
  'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }),
  'Carto Voyager': L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors, &copy; CARTO'
  })
};

baseLayers['Carto Positron'].addTo(map);

if (L.Control && L.Control.MiniMap) {
  const miniMapLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png');
  new L.Control.MiniMap(miniMapLayer, {
    toggleDisplay: true,
    minimized: false,
    position: 'bottomright',
    width: 170,
    height: 110,
    zoomLevelOffset: -5
  }).addTo(map);
}

const overlays = {};
const overlayControl = L.control.layers(baseLayers, overlays, { collapsed: true, position: 'topright' }).addTo(map);

const numberFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const numberFmt1 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const embeddedData = window.PERM_RECREATION_DATA || {};

function loadLocalData(name) {
  if (embeddedData[name]) {
    return Promise.resolve(embeddedData[name]);
  }
  const extension = name === 'analysis_summary' ? 'json' : 'geojson';
  return fetch(`./data/${name}.${extension}`).then(response => {
    if (!response.ok) {
      throw new Error(`Failed to load ${name}: ${response.status}`);
    }
    return response.json();
  });
}

function recTypeLabel(value) {
  return {
    park: 'Парк',
    garden: 'Сад',
    recreation_ground: 'Рекреационная территория'
  }[value] || value || 'Без типа';
}

function deficitLabel(value) {
  return {
    no_demand: 'Нет жилой нагрузки',
    low: 'Низкий дефицит',
    medium: 'Средний дефицит',
    high: 'Высокий дефицит'
  }[value] || value;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function popupHtml(title, rows) {
  const body = rows.map(([term, value]) => (
    `<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd>`
  )).join('');
  return `
    <article>
      <h3 class="popup-title">${escapeHtml(title)}</h3>
      <dl class="popup-grid">${body}</dl>
    </article>
  `;
}

function deficitColor(value) {
  if (value === 'high') return '#bf654c';
  if (value === 'medium') return '#e4b985';
  if (value === 'low') return '#f4dfbb';
  return '#f2f2f2';
}

function priorityColor(value) {
  return value === 'high' ? '#ad4a32' : '#d79a4b';
}

function residentialLoadColor(value) {
  if (!value || value <= 0) return '#ffffff';
  if (value >= 140000) return '#bf654c';
  if (value >= 50000) return '#d89461';
  if (value >= 6000) return '#e4c8a1';
  return '#f7efe3';
}

function legendRow(symbolClass, label, style = '') {
  return `<div class="legend-row"><span class="${symbolClass}" style="${style}"></span>${label}</div>`;
}

function layerSymbolHtml(item) {
  return item.symbol || '<span class="legend-chip"></span>';
}

function syncLayer(mapInstance, layer, shouldShow) {
  const visible = mapInstance.hasLayer(layer);
  if (shouldShow && !visible) {
    mapInstance.addLayer(layer);
  } else if (!shouldShow && visible) {
    mapInstance.removeLayer(layer);
  }
}

function createLayerManager(layerItems) {
  const manager = document.getElementById('layerManager');
  const details = document.getElementById('layerDetails');
  if (!manager || !details) return;

  const controlsByName = new Map();

  function showDetails(item) {
    const legend = item.legend?.length ? `<div class="detail-legend">${item.legend.join('')}</div>` : '';
    details.innerHTML = `
      <h3>${escapeHtml(item.name)}</h3>
      <p>${escapeHtml(item.description)}</p>
      <dl>
        <dt>Показатель</dt><dd>${escapeHtml(item.metric)}</dd>
        <dt>Отображение</dt><dd>${escapeHtml(item.method)}</dd>
      </dl>
      ${legend}
    `;
  }

  function updateControls() {
    layerItems.forEach(item => {
      const input = controlsByName.get(item.name);
      if (input) input.checked = map.hasLayer(item.layer);
    });
    const activeCount = layerItems.filter(item => map.hasLayer(item.layer)).length;
    document.getElementById('zoomStage').textContent = `Режим: включено слоёв ${activeCount} из ${layerItems.length}`;
  }

  manager.innerHTML = '';
  layerItems.forEach(item => {
    const label = document.createElement('label');
    label.className = 'layer-toggle';
    label.tabIndex = 0;
    label.innerHTML = `
      <input type="checkbox">
      <span class="layer-symbols" aria-hidden="true">${layerSymbolHtml(item)}</span>
      <span class="layer-toggle-body">
        <strong>${escapeHtml(item.name)}</strong>
        <small>${escapeHtml(item.short)}</small>
      </span>
    `;

    const input = label.querySelector('input');
    input.checked = map.hasLayer(item.layer);
    input.addEventListener('change', () => syncLayer(map, item.layer, input.checked));
    label.addEventListener('mouseenter', () => showDetails(item));
    label.addEventListener('focus', () => showDetails(item));
    label.addEventListener('click', () => showDetails(item));
    controlsByName.set(item.name, input);
    manager.appendChild(label);
  });

  map.on('layeradd layerremove', updateControls);
  showDetails(layerItems.find(item => item.name === 'Приоритетные территории') || layerItems[0]);
  updateControls();
}

function toggleMobilePanel() {
  const panel = document.querySelector('.side-panel');
  const btn = document.getElementById('mobileToggle');
  btn.addEventListener('click', () => {
    panel.classList.toggle('is-open');
    const open = panel.classList.contains('is-open');
    btn.setAttribute('aria-expanded', String(open));
  });
}

function setMetrics(summary) {
  document.getElementById('metric-recreation').textContent = numberFmt.format(summary.layers.recreation_ply);
  document.getElementById('metric-priority').textContent = numberFmt.format(summary.grid_stats.priority_cell_count);
  document.getElementById('metric-high').textContent = numberFmt.format(summary.grid_stats.deficit_counts.high);
}

Promise.all([
  loadLocalData('perm_boundary'),
  loadLocalData('city_mask'),
  loadLocalData('recreation_ply'),
  loadLocalData('recreation_pnt'),
  loadLocalData('access_800m'),
  loadLocalData('deficit_zones'),
  loadLocalData('deficit_grid'),
  loadLocalData('priority_cells'),
  loadLocalData('pressure_points'),
  loadLocalData('analysis_summary')
]).then(([boundary, cityMask, recreationPly, recreationPnt, access, deficitZones, deficitGrid, priorityCells, pressurePoints, summary]) => {
  setMetrics(summary);

  const boundaryLayer = L.geoJSON(boundary, {
    style: {
      color: '#22313f',
      weight: 2.2,
      fillOpacity: 0,
      opacity: 0.95
    }
  }).addTo(map);

  const recreationLayer = L.geoJSON(recreationPly, {
    style: feature => {
      const type = feature.properties.rec_type;
      const fill = type === 'garden' ? '#8fd177' : type === 'recreation_ground' ? '#a8d98d' : '#68b35a';
      const outline = type === 'garden' ? '#3f7b32' : type === 'recreation_ground' ? '#4d8c3d' : '#2f6b2d';
      return {
        color: outline,
        weight: 1.1,
        fillColor: fill,
        fillOpacity: 0.8
      };
    },
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      layer.bindPopup(popupHtml(props.name || 'Объект рекреации', [
        ['Тип', recTypeLabel(props.rec_type)],
        ['Площадь', `${numberFmt.format(props.area_m2)} м²`]
      ]));
      layer.bindTooltip(`${props.name || recTypeLabel(props.rec_type)} · ${numberFmt.format(props.area_m2)} м²`, {
        sticky: true,
        className: 'feature-tooltip'
      });
      layer.on({
        mouseover: event => event.target.setStyle({ weight: 2.2, fillOpacity: 0.92 }),
        mouseout: event => recreationLayer.resetStyle(event.target)
      });
    }
  }).addTo(map);

  const accessLayer = L.geoJSON(access, {
    style: {
      color: '#7bbf9a',
      weight: 1.0,
      fillColor: '#b7e4c7',
      fillOpacity: 0.22
    }
  }).addTo(map);

  const priorityTerritoryLayer = L.geoJSON(deficitZones, {
    style: feature => ({
      color: priorityColor(feature.properties.priority_level),
      weight: feature.properties.priority_level === 'high' ? 1.5 : 1.1,
      fillColor: priorityColor(feature.properties.priority_level),
      fillOpacity: feature.properties.priority_level === 'high' ? 0.24 : 0.17,
      dashArray: feature.properties.priority_level === 'high' ? null : '6 5'
    }),
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      layer.bindPopup(popupHtml(`Приоритетная территория ${props.zone_id}`, [
        ['Приоритет', deficitLabel(props.priority_level)],
        ['Ячеек в зоне', numberFmt.format(props.cell_count)],
        ['Высоких ячеек', numberFmt.format(props.high_cell_count)],
        ['Жилая нагрузка', `${numberFmt.format(props.res_floor_area_m2)} м² расч. жилой площади`],
        ['Средний счёт дефицита', numberFmt1.format(props.avg_deficit_score)],
        ['Среднее покрытие доступа', `${numberFmt1.format(props.avg_coverage_share * 100)} %`]
      ]));
      layer.bindTooltip(`${deficitLabel(props.priority_level)} · ${numberFmt.format(props.cell_count)} ячеек`, {
        sticky: true,
        className: 'feature-tooltip'
      });
      layer.on({
        mouseover: event => event.target.setStyle({ weight: 2.3, fillOpacity: 0.34 }),
        mouseout: event => priorityTerritoryLayer.resetStyle(event.target)
      });
    }
  }).addTo(map);

  const deficitLayer = L.geoJSON(deficitGrid, {
    style: feature => ({
      color: '#ffffff',
      weight: 0.25,
      fillColor: deficitColor(feature.properties.deficit_class),
      fillOpacity: feature.properties.deficit_class === 'no_demand' ? 0.06 : 0.48
    }),
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      layer.bindPopup(popupHtml(`Ячейка ${props.cell_id}`, [
        ['Дефицит', deficitLabel(props.deficit_class)],
        ['Счёт дефицита', numberFmt1.format(props.deficit_score)],
        ['Жилая нагрузка', `${numberFmt.format(props.res_floor_area_m2)} м² расч. жилой площади`],
        ['Покрытие доступа', `${numberFmt1.format(props.coverage_share * 100)} %`],
        ['До ближайшей рекреации', `${numberFmt1.format(props.nearest_rec_m)} м`]
      ]));
      layer.bindTooltip(`${deficitLabel(props.deficit_class)} · ${numberFmt.format(props.res_floor_area_m2)} м² жилой нагрузки`, {
        sticky: true,
        className: 'feature-tooltip'
      });
    }
  });

  const residentialLoadLayer = L.geoJSON(deficitGrid, {
    style: feature => {
      const value = feature.properties.res_floor_area_m2 || 0;
      return {
        color: '#ffffff',
        weight: 0.2,
        fillColor: residentialLoadColor(value),
        fillOpacity: value > 0 ? 0.68 : 0
      };
    },
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      layer.bindPopup(popupHtml(`Жилая нагрузка, ячейка ${props.cell_id}`, [
        ['Показатель', 'Расчётная суммарная жилая площадь'],
        ['Значение', `${numberFmt.format(props.res_floor_area_m2)} м²`],
        ['Дефицит рекреации', deficitLabel(props.deficit_class)],
        ['Покрытие доступом', `${numberFmt1.format(props.coverage_share * 100)} %`]
      ]));
      layer.bindTooltip(`${numberFmt.format(props.res_floor_area_m2)} м² расчётной жилой площади`, {
        sticky: true,
        className: 'feature-tooltip'
      });
    }
  });

  const priorityLayer = L.geoJSON(priorityCells, {
    style: feature => ({
      color: priorityColor(feature.properties.priority_level),
      weight: feature.properties.priority_level === 'high' ? 1.4 : 1.0,
      fillColor: priorityColor(feature.properties.priority_level),
      fillOpacity: 0.26
    }),
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      layer.bindPopup(popupHtml(`Приоритетная ячейка ${props.cell_id}`, [
        ['Уровень приоритета', deficitLabel(props.priority_level)],
        ['Почему приоритет', props.priority_reason || 'Недостаточная доступность рекреации при жилой нагрузке'],
        ['Счёт дефицита', numberFmt1.format(props.deficit_score)],
        ['Жилая нагрузка', `${numberFmt.format(props.res_floor_area_m2)} м² расч. жилой площади`],
        ['Покрытие доступа', `${numberFmt1.format(props.coverage_share * 100)} %`]
      ]));
      layer.bindTooltip(`${deficitLabel(props.priority_level)} · ${numberFmt1.format(props.deficit_score)} балла дефицита`, {
        sticky: true,
        className: 'feature-tooltip'
      });
    }
  });

  const markerById = {};
  const searchSource = L.geoJSON(recreationPnt, {
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
      radius: 0,
      opacity: 0,
      fillOpacity: 0,
      interactive: false
    })
  });
  const markerCluster = L.markerClusterGroup ? L.markerClusterGroup({
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    disableClusteringAtZoom: 14,
    maxClusterRadius: 52,
    iconCreateFunction: cluster => L.divIcon({
      html: `<div class="cluster-icon">${cluster.getChildCount()}</div>`,
      className: '',
      iconSize: [40, 40]
    })
  }) : L.layerGroup();

  const recreationPointLayer = L.geoJSON(recreationPnt, {
    pointToLayer: (feature, latlng) => {
      const marker = L.circleMarker(latlng, {
        radius: 5.5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#2e7d32',
        fillOpacity: 0.96
      });
      return marker;
    },
    onEachFeature: (feature, layer) => {
      const props = feature.properties;
      const title = props.name || `${recTypeLabel(props.rec_type)} без названия`;
      markerById[props.rec_id] = layer;
      layer.bindPopup(popupHtml(title, [
        ['Тип', recTypeLabel(props.rec_type)],
        ['Площадь', `${numberFmt.format(props.area_m2)} м²`]
      ]));
      layer.bindTooltip(`${title} · ${recTypeLabel(props.rec_type)}`, {
        sticky: true,
        className: 'feature-tooltip'
      });
      markerCluster.addLayer(layer);
    }
  });
  markerCluster.addTo(map);
  if (markerCluster.on) {
    markerCluster.on('clustermouseover', event => {
    event.layer.bindTooltip(`Кластер: ${event.layer.getChildCount()} рекреационных объектов`, {
      sticky: true,
      className: 'feature-tooltip'
    }).openTooltip();
    });
  }

  const heatData = pressurePoints.features.map(feature => [
    feature.geometry.coordinates[1],
    feature.geometry.coordinates[0],
    Math.max(0.15, feature.properties.deficit_score / 100)
  ]);
  const heatLayer = L.heatLayer ? L.heatLayer(heatData, {
    radius: 22,
    blur: 20,
    maxZoom: 15,
    minOpacity: 0.25,
    gradient: {
      0.2: '#d9ecd0',
      0.45: '#7ecf5c',
      0.7: '#f0b347',
      1.0: '#c7481b'
    }
  }) : L.layerGroup();

  const cityMaskLayer = L.geoJSON(cityMask, {
    interactive: false,
    style: {
      stroke: false,
      fillColor: '#f8faf5',
      fillOpacity: 0.88
    }
  });

  overlays['Граница города'] = boundaryLayer;
  overlays['Рекреационные территории'] = recreationLayer;
  overlays['Объекты рекреации'] = markerCluster;
  overlays['Зона доступности 800 м'] = accessLayer;
  overlays['Приоритетные территории'] = priorityTerritoryLayer;
  overlays['Дефицит обеспеченности 500 м'] = deficitLayer;
  overlays['Приоритетные ячейки 500 м'] = priorityLayer;
  overlays['Жилая нагрузка'] = residentialLoadLayer;
  overlays['Тепловая модель дефицита'] = heatLayer;

  Object.entries(overlays).forEach(([name, layer]) => overlayControl.addOverlay(layer, name));

  const layerItems = [
    {
      name: 'Граница города',
      short: 'Контур территории анализа',
      description: 'Рабочая граница Перми, в пределах которой рассчитаны показатели доступности, жилой нагрузки и дефицита рекреационной обеспеченности.',
      metric: 'Граница анализа',
      method: 'Линейный контур',
      layer: boundaryLayer,
      symbol: '<span class="legend-line boundary-line"></span>',
      legend: [legendRow('legend-line boundary-line', 'Граница Перми')]
    },
    {
      name: 'Рекреационные территории',
      short: 'Полигоны парков, садов и зелёных общественных пространств',
      description: 'Существующие территории рекреационной инфраструктуры: парки, сады и другие общественные зелёные пространства, выделенные по данным OSM.',
      metric: 'Тип объекта и площадь, м²',
      method: 'Категориальные полигоны',
      layer: recreationLayer,
      symbol: '<span class="legend-swatch swatch-green"></span>',
      legend: [
        legendRow('legend-swatch swatch-green', 'Парк'),
        legendRow('legend-swatch swatch-mint', 'Сад / рекреационная территория')
      ]
    },
    {
      name: 'Объекты рекреации',
      short: 'Точки рекреационных объектов; при отдалении объединяются в группы',
      description: 'Точечное представление рекреационных объектов. При уменьшении масштаба близко расположенные точки объединяются, а число в круге показывает количество объектов в группе.',
      metric: 'Количество объектов в группе',
      method: 'Маркеры с масштабным агрегированием',
      layer: markerCluster,
      symbol: '<span class="legend-cluster"></span>',
      legend: [
        legendRow('legend-cluster', 'Группа объектов с количеством'),
        legendRow('legend-dot', 'Отдельный рекреационный объект')
      ]
    },
    {
      name: 'Зона доступности 800 м',
      short: 'Территории в радиусе 800 м от рекреационных объектов',
      description: 'Показывает часть города, находящуюся в пределах 800 м от существующих рекреационных объектов. Слой используется как упрощённая оценка пространственной доступности.',
      metric: 'Покрытие доступностью, % площади ячейки',
      method: 'Полупрозрачные буферы',
      layer: accessLayer,
      symbol: '<span class="legend-swatch swatch-mint"></span>',
      legend: [legendRow('legend-swatch swatch-mint', 'Зона доступности 800 м')]
    },
    {
      name: 'Приоритетные территории',
      short: 'Территории с высокой жилой нагрузкой и слабой доступностью рекреации',
      description: 'Обобщённые зоны, сформированные из соседних проблемных ячеек. Их можно рассматривать как участки первоочередного поиска новых скверов, парков, благоустроенных прогулочных связей или улучшения существующих зелёных пространств.',
      metric: 'Уровень приоритета, число ячеек, средний дефицит',
      method: 'Обобщённые полигоны приоритета',
      layer: priorityTerritoryLayer,
      symbol: '<span class="legend-zone zone-high"></span>',
      legend: [
        legendRow('legend-zone zone-medium', 'Средний приоритет'),
        legendRow('legend-zone zone-high', 'Высокий приоритет')
      ]
    },
    {
      name: 'Дефицит обеспеченности 500 м',
      short: 'Расчётный индекс по ячейкам 500×500 м',
      description: 'Регулярная сетка показывает локальный дефицит рекреационной обеспеченности. Для каждой ячейки сопоставлены расчётная жилая площадь, доля покрытия зоной доступности 800 м и расстояние до ближайшего рекреационного объекта.',
      metric: 'Класс и индекс дефицита рекреационной обеспеченности',
      method: 'Картограмма по регулярной сетке',
      layer: deficitLayer,
      symbol: '<span class="legend-chip" style="background:#bf654c"></span>',
      legend: [
        legendRow('legend-chip', 'Низкий дефицит', 'background:#f4dfbb'),
        legendRow('legend-chip', 'Средний дефицит', 'background:#e4b985'),
        legendRow('legend-chip', 'Высокий дефицит', 'background:#bf654c')
      ]
    },
    {
      name: 'Приоритетные ячейки 500 м',
      short: 'Ячейки для поиска площадок новых рекреационных решений',
      description: 'Отобранные ячейки расчётной сетки, где высокая жилая нагрузка совпадает с недостаточной доступностью рекреации. В таких местах уместно проверять возможность новых малых скверов, озеленённых дворовых связей, прогулочных маршрутов или усиления существующих общественных пространств.',
      metric: 'Уровень приоритета и причина попадания',
      method: 'Выделенная картограмма',
      layer: priorityLayer,
      symbol: '<span class="legend-zone zone-medium"></span>',
      legend: [
        legendRow('legend-zone zone-medium', 'Средний приоритет'),
        legendRow('legend-zone zone-high', 'Высокий приоритет')
      ]
    },
    {
      name: 'Жилая нагрузка',
      short: 'Оценка потенциального спроса на рекреацию по жилой застройке',
      description: 'Картограмма расчётной суммарной жилой площади в ячейках 500×500 м. Чем темнее ячейка, тем выше потенциальная нагрузка на ближайшие рекреационные пространства.',
      metric: 'м² расчётной жилой площади',
      method: 'Картограмма по регулярной сетке',
      layer: residentialLoadLayer,
      symbol: '<span class="legend-chip legend-load-high"></span>',
      legend: [
        legendRow('legend-chip legend-load-low', 'до 6 000 м²'),
        legendRow('legend-chip legend-load-mid', '50 000–140 000 м²'),
        legendRow('legend-chip legend-load-high', 'более 140 000 м²')
      ]
    },
    {
      name: 'Тепловая модель дефицита',
      short: 'Сглаженные зоны концентрации расчётного дефицита',
      description: 'Плотностная модель сглаживает значения проблемных ячеек и показывает не отдельные квадраты, а устойчивые ядра концентрации дефицита. Слой нужен для быстрого поиска крупных фрагментов города, где дефицит носит не точечный, а районный характер.',
      metric: 'Индекс дефицита рекреационной обеспеченности',
      method: 'Плотностная модель',
      layer: heatLayer,
      symbol: '<span class="legend-heat"></span>',
      legend: [legendRow('legend-heat', 'Концентрация дефицита')]
    }
  ];

  map.on('layeradd', event => {
    if (event.layer === heatLayer && !map.hasLayer(cityMaskLayer)) {
      cityMaskLayer.addTo(map);
      boundaryLayer.bringToFront();
    }
  });
  map.on('layerremove', event => {
    if (event.layer === heatLayer && map.hasLayer(cityMaskLayer)) {
      map.removeLayer(cityMaskLayer);
    }
  });

  if (L.Control && L.Control.Search) {
    const searchControl = new L.Control.Search({
      layer: searchSource,
      propertyName: 'name',
      marker: false,
      moveToLocation: (latlng, title, mapInstance) => {
        mapInstance.setView(latlng, 15);
      },
      textPlaceholder: 'Найти парк или сквер',
      position: 'topright',
      initial: false,
      zoom: 15
    });
    map.addControl(searchControl);
    searchControl.on('search:locationfound', event => {
      const recId = event.layer?.feature?.properties?.rec_id;
      const target = markerById[recId];
      if (target && markerCluster.zoomToShowLayer) {
        markerCluster.zoomToShowLayer(target, () => target.openPopup());
      } else if (target) {
        target.openPopup();
      }
    });
  }

  map.fitBounds(boundaryLayer.getBounds(), { padding: [20, 20] });
  accessLayer.bringToBack();
  priorityTerritoryLayer.bringToBack();
  accessLayer.bringToBack();
  recreationLayer.bringToFront();
  boundaryLayer.bringToFront();
  createLayerManager(layerItems);
  toggleMobilePanel();
}).catch(error => {
  console.error(error);
  alert('Не удалось загрузить данные карты. Проверьте, что проект открыт через локальный сервер или на хостинге.');
});
