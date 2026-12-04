import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  PanResponder,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

type Grid = number[][];
const BEST_KEY = '@game2048_best';

const TILE_COLORS: Record<number, { bg: string; text: string }> = {
  0: { bg: '#292524', text: 'transparent' },
  2: { bg: '#EEE4DA', text: '#776E65' },
  4: { bg: '#EDE0C8', text: '#776E65' },
  8: { bg: '#F2B179', text: '#F9F6F2' },
  16: { bg: '#F59563', text: '#F9F6F2' },
  32: { bg: '#F67C5F', text: '#F9F6F2' },
  64: { bg: '#F65E3B', text: '#F9F6F2' },
  128: { bg: '#EDCF72', text: '#F9F6F2' },
  256: { bg: '#EDCC61', text: '#F9F6F2' },
  512: { bg: '#EDC850', text: '#F9F6F2' },
  1024: { bg: '#EDC53F', text: '#F9F6F2' },
  2048: { bg: '#EDC22E', text: '#F9F6F2' },
};

const createEmptyGrid = (): Grid =>
  Array.from({ length: 4 }, () => Array(4).fill(0));

const addRandomTile = (grid: Grid): Grid => {
  const empty: { r: number; c: number }[] = [];
  grid.forEach((row, r) =>
    row.forEach((val, c) => {
      if (val === 0) empty.push({ r, c });
    })
  );
  if (empty.length === 0) return grid;
  const { r, c } = empty[Math.floor(Math.random() * empty.length)];
  const copy = grid.map((row) => [...row]);
  copy[r][c] = Math.random() < 0.9 ? 2 : 4;
  return copy;
};

const slideRowLeft = (row: number[]): { newRow: number[]; gained: number } => {
  const filtered = row.filter((v) => v !== 0);
  let gained = 0;
  for (let i = 0; i < filtered.length - 1; i++) {
    if (filtered[i] === filtered[i + 1]) {
      filtered[i] *= 2;
      gained += filtered[i];
      filtered[i + 1] = 0;
    }
  }
  const merged = filtered.filter((v) => v !== 0);
  while (merged.length < 4) merged.push(0);
  return { newRow: merged, gained };
};

export default function Game2048Screen() {
  const [isMounted, setIsMounted] = useState(false);
  const [grid, setGrid] = useState<Grid>(createEmptyGrid);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    setIsMounted(true);
    setGrid(addRandomTile(addRandomTile(createEmptyGrid())));
    AsyncStorage.getItem(BEST_KEY).then((val) => {
      if (val) setBest(Number(val));
    });
  }, []);

  const updateScore = async (points: number) => {
    setScore((prev) => {
      const next = prev + points;
      if (next > best) {
        setBest(next);
        AsyncStorage.setItem(BEST_KEY, next.toString());
      }
      return next;
    });
  };

  const move = (dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
    setGrid((currentGrid) => {
      let totalGained = 0;
      let nextGrid = currentGrid.map((r) => [...r]);

      const rotateClockwise = (m: Grid): Grid =>
        m[0].map((_, idx) => m.map((row) => row[idx]).reverse());

      let rotations = 0;
      if (dir === 'UP') rotations = 3;
      if (dir === 'RIGHT') rotations = 2;
      if (dir === 'DOWN') rotations = 1;

      for (let i = 0; i < rotations; i++) nextGrid = rotateClockwise(nextGrid);

      nextGrid = nextGrid.map((row) => {
        const { newRow, gained } = slideRowLeft(row);
        totalGained += gained;
        return newRow;
      });

      for (let i = 0; i < (4 - rotations) % 4; i++) {
        nextGrid = rotateClockwise(nextGrid);
      }

      const changed = JSON.stringify(currentGrid) !== JSON.stringify(nextGrid);
      if (changed) {
        if (totalGained > 0) updateScore(totalGained);
        return addRandomTile(nextGrid);
      }
      return currentGrid;
    });
  };

  const resetGame = () => {
    setGrid(addRandomTile(addRandomTile(createEmptyGrid())));
    setScore(0);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gesture) => {
        const { dx, dy } = gesture;
        if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          move(dx > 0 ? 'RIGHT' : 'LEFT');
        } else {
          move(dy > 0 ? 'DOWN' : 'UP');
        }
      },
    })
  ).current;

  // Не рендерим игру на сервере до загрузки в браузере
  if (!isMounted) {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreLabel}>СЧЁТ</Text>
          <Text style={styles.scoreValue}>{score}</Text>
        </View>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreLabel}>РЕКОРД</Text>
          <Text style={styles.scoreValue}>{best}</Text>
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={resetGame}>
          <Ionicons name="refresh" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.board} {...panResponder.panHandlers}>
        {grid.map((row, rIdx) => (
          <View key={rIdx} style={styles.row}>
            {row.map((val, cIdx) => {
              const styleInfo = TILE_COLORS[val] || { bg: '#3C3A32', text: '#F9F6F2' };
              return (
                <View
                  key={cIdx}
                  style={[styles.tile, { backgroundColor: styleInfo.bg }]}
                >
                  <Text
                    style={[
                      styles.tileText,
                      { color: styleInfo.text, fontSize: val >= 1024 ? 22 : 28 },
                    ]}
                  >
                    {val > 0 ? val : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.dpad}>
        <TouchableOpacity style={styles.arrowBtn} onPress={() => move('UP')}>
          <Ionicons name="chevron-up" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.dpadMiddle}>
          <TouchableOpacity style={styles.arrowBtn} onPress={() => move('LEFT')}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.arrowBtn} onPress={() => move('DOWN')}>
            <Ionicons name="chevron-down" size={28} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.arrowBtn} onPress={() => move('RIGHT')}>
            <Ionicons name="chevron-forward" size={28} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1917',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    maxWidth: 340,
    marginBottom: 20,
  },
  scoreBox: {
    flex: 1,
    backgroundColor: '#292524',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  scoreLabel: { color: '#A8A29E', fontSize: 11, fontWeight: 'bold' },
  scoreValue: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  newBtn: {
    backgroundColor: '#D97706',
    borderRadius: 12,
    width: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    backgroundColor: '#44403C',
    padding: 8,
    borderRadius: 16,
    gap: 8,
    width: '100%',
    maxWidth: 340,
    aspectRatio: 1,
  },
  row: { flex: 1, flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { fontWeight: 'bold' },
  dpad: { alignItems: 'center', marginTop: 24, gap: 8 },
  dpadMiddle: { flexDirection: 'row', gap: 8 },
  arrowBtn: {
    width: 56,
    height: 56,
    backgroundColor: '#292524',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
