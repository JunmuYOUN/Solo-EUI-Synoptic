Solar Orbiter EUI / SDO AIA synoptic archive
============================================

EUI/
    Solar Orbiter EUI/FSI Level 1 observations at 174 and 304 Angstrom.
    Filenames contain the observation time. Channel counts differ.
    Source and release notes
    https://data.observatory.be/science/solo/eui/releases/202606_release_7.0/

AIA_synoptic/
    Synoptic v1.2 combines prepared AIA data with FSI-based estimates.
    The FSI view uses calibrated 174 and 304 Angstrom images for the 171
    and 304 channels and synthetic 94, 131, 193, 211 and 335 channels.
    Intensities are in AIA-equivalent DN/s.
    The 304 map for 2025-03-30 12:00 UTC is missing.

EM/
    Emission measures in cm^-5 for 0.6-1, 1-2, 2-4 and 4-8 MK.
    The inversion uses log10(T/K) from 5.0 to 7.0 with k = 0.5.
    The maps include the v1.2 band-dependent limb correction.

Weighted_Temperature/
    DEM-weighted temperature in MK, calculated as the ratio of the blended
    first and zeroth DEM moments over 20 temperature bins. The weights are
    the v1.2 spatial weights without the band-specific EM correction.

The synoptic maps use a 720 x 360 Carrington cylindrical equal-area grid.
Map names give the nominal UTC slot. Refer to the FITS headers for actual
exposure times. Unobserved pixels are NaN. Last modified is the UTC archive
file timestamp, which may differ from the observation time.

catalog.json groups files by folder. Each row gives the filename, length in
bytes and SHA-256 digest. Each path is relative to the release root.
