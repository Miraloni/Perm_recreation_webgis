window.PERM_RECREATION_DATA = window.PERM_RECREATION_DATA || {};
window.PERM_RECREATION_DATA["analysis_summary"] = {
  "grid_size_m": 500.0,
  "access_distance_m": 800.0,
  "min_recreation_area_m2": 2000.0,
  "layers": {
    "perm_boundary": 1,
    "city_mask": 1,
    "recreation_ply": 116,
    "recreation_pnt": 116,
    "recreation_clusters": 35,
    "access_800m": 10,
    "residential_grid": 3372,
    "deficit_grid": 3372,
    "priority_cells": 195,
    "deficit_zones": 37,
    "pressure_points": 737
  },
  "recreation_stats": {
    "raw_features": 906,
    "kept_features": 116,
    "skipped_type": 742,
    "skipped_small": 48,
    "total_area_m2": 2124020.66
  },
  "building_stats": {
    "raw_features": 21776,
    "kept_features": 21761,
    "skipped_small": 15,
    "total_floor_area_m2": 41849132.74
  },
  "grid_stats": {
    "grid_cell_count": 3372,
    "demand_q33": 6414.67,
    "demand_q66": 51217.08,
    "demand_q85": 140586.53,
    "deficit_counts": {
      "no_demand": 2635,
      "low": 542,
      "medium": 156,
      "high": 39
    },
    "priority_cell_count": 195,
    "deficit_zone_count": 37
  }
};
