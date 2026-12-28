"""HK1980 Grid (EPSG:2326) <-> WGS84, standard library only. Checked against pyproj in tests/test_bake.py."""
import math

A, F = 6378388.0, 1 / 297.0                       # International 1924
E2 = F * (2 - F)
LAT0, LON0 = math.radians(22 + 18 / 60 + 43.68 / 3600), math.radians(114 + 10 / 60 + 42.80 / 3600)
FE, FN = 836694.05, 819069.80
AW, FW = 6378137.0, 1 / 298.257223563
E2W = FW * (2 - FW)
# HK80 -> WGS84 as a position vector transform (metres, arc seconds, ppm), from the EPSG registry
T = (-162.619, -276.959, -161.764, 0.067753, -2.24365, -1.15883, -1.09425)

def _m(phi):
    e4, e6 = E2 ** 2, E2 ** 3
    return A * ((1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi - (3 * E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * math.sin(2 * phi)
                + (15 * e4 / 256 + 45 * e6 / 1024) * math.sin(4 * phi) - (35 * e6 / 3072) * math.sin(6 * phi))
_M0 = _m(LAT0)

def _xyz(phi, lam, a, e2):
    n = a / math.sqrt(1 - e2 * math.sin(phi) ** 2)
    return n * math.cos(phi) * math.cos(lam), n * math.cos(phi) * math.sin(lam), n * (1 - e2) * math.sin(phi)

def _geo(x, y, z, a, e2):
    p = math.hypot(x, y); phi = math.atan2(z, p * (1 - e2))
    for _ in range(6):
        n = a / math.sqrt(1 - e2 * math.sin(phi) ** 2); phi = math.atan2(z + e2 * n * math.sin(phi), p)
    return phi, math.atan2(y, x)

def _shift(v, inverse=False):
    dx, dy, dz, rx, ry, rz, s = T
    rx, ry, rz = (math.radians(q / 3600) for q in (rx, ry, rz)); k = 1 + s * 1e-6
    x, y, z = v
    if not inverse:
        return dx + k * (x - rz * y + ry * z), dy + k * (rz * x + y - rx * z), dz + k * (-ry * x + rx * y + z)
    x, y, z = (x - dx) / k, (y - dy) / k, (z - dz) / k
    return x + rz * y - ry * z, -rz * x + y + rx * z, ry * x - rx * y + z

def to_grid(lat, lon):
    """WGS84 degrees -> HK1980 (easting, northing) in metres."""
    phi, lam = _geo(*_shift(_xyz(math.radians(lat), math.radians(lon), AW, E2W), True), A, E2)
    ep2 = E2 / (1 - E2); n = A / math.sqrt(1 - E2 * math.sin(phi) ** 2)
    t, c, a = math.tan(phi) ** 2, ep2 * math.cos(phi) ** 2, (lam - LON0) * math.cos(phi)
    e = FE + n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * a ** 5 / 120)
    nn = FN + _m(phi) - _M0 + n * math.tan(phi) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24)
    return e, nn

def to_wgs(e, n):
    """HK1980 (easting, northing) -> WGS84 degrees, by Newton steps on to_grid (good to well under a millimetre)."""
    lat, lon = 22.312133 + (n - FN) / 110750, 114.178556 + (e - FE) / 103000
    for _ in range(6):
        e1, n1 = to_grid(lat, lon); lat += (n - n1) / 110750; lon += (e - e1) / 103000
    return lat, lon
