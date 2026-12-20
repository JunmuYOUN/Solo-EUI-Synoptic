"""Regression checks for the FSI L1 strip. Run with python tools/test_fsi_coverage.py."""
from io import StringIO
import unittest
from unittest.mock import Mock
from fsi_coverage import DAY, daily_records, observations


class CoverageTest(unittest.TestCase):
    def test_both_sides_of_midnight(self):
        data = {"174": {DAY: 1, 2 * DAY - 1: 1}, "304": {
            DAY - 60001: 1, DAY - 60000: 3, DAY: 1, DAY + 60000: 2,
            DAY + 60001: 1, 2 * DAY: 4,
        }}
        records = daily_records(data)
        self.assertEqual(records[1]["both"], [
            [0, -60000, 3], [0, 0, 1], [0, 60000, 2], [1, DAY, 4],
        ])
        self.assertEqual(records[1]["304"], [[0, 1], [60000, 2], [60001, 1]])
        self.assertEqual(records[2]["both"], [])

    def test_versions_and_exposure_types(self):
        source = Mock()
        source.open.return_value = StringIO(
            "./L1/2024/10/28/solo_L1_eui-fsi174-image_20241028T150655177_V02.fits\n"
            "./L1/2024/10/28/solo_L1_eui-fsi174-image_20241028T150655177_V01.fits\n"
            "./L1/2024/10/28/solo_L1_eui-fsi304-image_20241028T150620177_V02.fits\n"
            "./L1/2024/10/28/solo_L1_eui-fsi304-image-short_20241028T150622177_V01.fits\n"
            "./L1/2024/10/28/solo_L1_eui-fsi174-image_20241028T150720177_V01_movementduring.fits\n"
        )
        (date,) = daily_records(observations(source)).values()
        self.assertEqual(date["174"], [[54415177, 2]])
        self.assertEqual(date["304"], [[54380177, 2]])
        self.assertEqual(date["both"], [[0, 54380177, 2]])


if __name__ == "__main__":
    unittest.main()
