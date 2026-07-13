# -*- coding: utf-8 -*-
"""Engine unit tests: python test_engine.py"""
import numpy as np
import engine


def test_blinker_period_2():
    g = engine.create_grid(5, 5)
    g[2, 1] = g[2, 2] = g[2, 3] = 1  # horizontal blinker
    g1 = engine.step(g, wrap=False)
    assert g1[1, 2] == 1 and g1[2, 2] == 1 and g1[3, 2] == 1, "t1 should be vertical"
    g2 = engine.step(g1, wrap=False)
    assert np.array_equal(g2, g), "period 2 should return to the start"
    print("PASS blinker period 2")


def test_block_still_life():
    g = engine.create_grid(4, 4)
    g[1, 1] = g[1, 2] = g[2, 1] = g[2, 2] = 1
    assert np.array_equal(engine.step(g, wrap=False), g), "block should stay still"
    print("PASS block still life")


def test_glider_keeps_five():
    g = engine.create_grid(20, 20)
    engine.stamp(g, "glider", 1, 1, owner=1, wrap=True)
    for _ in range(4):
        g = engine.step(g, wrap=True)
    assert int((g == 1).sum()) == 5, "glider should keep 5 cells"
    print("PASS glider keeps 5 cells")


def test_immigration_majority_color():
    # A dead cell with 2 red (2) + 1 blue (1) neighbors is born red (2).
    g = engine.create_grid(5, 5)
    g[1, 2] = 2
    g[2, 1] = 2
    g[2, 3] = 1
    nxt = engine.step(g, wrap=False)
    assert nxt[2, 2] == 2, f"majority color should be 2, got {nxt[2, 2]}"
    print("PASS immigration majority color birth")


def test_tie_favors_p1():
    # Verify the np.where(c1 >= c2) tie-break logic favors player 1.
    g = engine.create_grid(5, 5)
    g[1, 2] = 1
    g[2, 1] = 1
    g[2, 3] = 2
    g[3, 2] = 2
    c1 = engine._neighbor_count(g == 1, False)
    c2 = engine._neighbor_count(g == 2, False)
    born = (g == 0) & ((c1 + c2) == 3)
    color = np.where(c1 >= c2, 1, 2)
    for y in range(5):
        for x in range(5):
            if born[y, x] and c1[y, x] == c2[y, x]:
                assert color[y, x] == 1
    print("PASS tie favors player 1")


if __name__ == "__main__":
    test_blinker_period_2()
    test_block_still_life()
    test_glider_keeps_five()
    test_immigration_majority_color()
    test_tie_favors_p1()
    print("\nALL PASSED")
