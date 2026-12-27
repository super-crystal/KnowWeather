package cn.weatherly.app;

// Keep this pure so the widget's offline selection can be checked against
// web-src/weather-data.mjs without launching Android or requesting a location.
final class ForecastModel {
  private ForecastModel() {}

  static String select(String country, double latitude, double longitude, String choice) {
    switch (country) {
      case "US": return "gfs_seamless";
      case "JP": return "jma_seamless";
      case "DE": return "icon_seamless";
      case "FR": return "meteofrance_seamless";
      case "CA": return "gem_seamless";
      case "CN": case "HK": case "MO": case "TW":
        return "cma".equals(choice) ? "cma" : "ecmwf_ifs025";
      case "":
        if ("cma".equals(choice) && latitude >= 18 && latitude <= 54
            && longitude >= 73 && longitude <= 135) return "cma";
        break;
    }
    return "ecmwf_ifs025";
  }
}
