Solar Orbiter EUI / SDO AIA synoptic archive
============================================

EUI/
    Solar Orbiter EUI/FSI Level 1 observations at 174 and 304 Angstrom.
    Filenames contain the observation time. Channel counts differ.
    Source and release notes
    https://data.observatory.be/science/solo/eui/releases/202606_release_7.0/

FSI L1 timeline
    The top strip covers the full ROB release 7.0 files_L1.txt inventory
    of regular, unflagged fsi174-image and fsi304-image exposures. Short,
    occulter, dark, LED and movement-flagged files are excluded. The
    times link directly to the original FITS at ROB. This coverage is
    independent of the smaller EUI/ and synoptic selections below.
    Both lists every combination whose filename UTC times differ by
    at most 60.000 s, assigned to the 174 date even across midnight.
    A frame may appear in multiple pairs. Single channels include all
    regular exposures, including frames without a match.

    Monthly totals sum the daily counts for the selected mode. A zero
    means no matching observations. Blank cells fall outside the release.
    Select a month to see daily counts, then a date for hourly counts.
    Select an hour to list its FITS links. Both groups pairs by the 174
    timestamp in UTC. The day fraction counts UTC days with at least one
    match within the selected period.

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
