import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Check } from 'lucide-react-native';
import { FONTS } from '@/theme';
import { TableButton } from './TableButton';
import { useActionGuard } from './useActionGuard';

/** The web's key, so a couple that saw the guide on one does not see it again on the other. */
const SEEN_KEY = 'tod_couples_table_guide';

export const hasSeenTableGuide = (): boolean => {
  // Without storage the guide would come back in every game.
  try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return true; }
};

const rememberTableGuide = () => {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* not remembered */ }
};

export type GuideAnchor = 'actions' | 'progress' | 'tools';
export interface GuideBox { x: number; y: number; width: number; height: number }

interface GuideStep {
  anchor: GuideAnchor;
  title: string;
  text: string;
}

const STEPS: readonly GuideStep[] = [
  {
    anchor: 'actions',
    title: 'Nút vàng là việc kế tiếp',
    text: 'Rút bài, xem nội dung, hoàn thành: luôn ở chỗ này. Không thích lá nào thì bỏ qua, không ai bị ép.',
  },
  {
    anchor: 'progress',
    title: 'Làm lá nào, Tim Hồng đầy thêm',
    text: 'Tim đầy 100% và cởi hết đồ qua lá bài thì Bộ Tư thế mở. Mỗi lá làm xong còn cho sao: chạm Độ nóng để xem sao dùng làm gì.',
  },
  {
    anchor: 'tools',
    title: 'Nghỉ lúc nào cũng được',
    text: 'Tạm dừng làm đồng hồ đứng lại. Bấm nhầm thì có 5 giây để hoàn tác.',
  },
];

/** The last step for a couple that turned the Ẩn nhanh button on at Setup. */
const SAFETY_WITH_HIDE: GuideStep = {
  anchor: 'tools',
  title: 'Nghỉ hoặc ẩn lúc nào cũng được',
  text: 'Tạm dừng làm đồng hồ đứng lại. Ẩn nhanh che cả màn hình trong một chạm. Bấm nhầm thì có 5 giây để hoàn tác.',
};

const PANEL_WIDTH = 320;
const EDGE = 10;
const DIM = 'rgba(0,0,0,0.72)';

interface TableGuideProps {
  onClose: () => void;
  /** Where an anchor is, in the table's own coordinates. */
  measure: (anchor: GuideAnchor) => Promise<GuideBox | null>;
  /** The size of the table. */
  area: { width: number; height: number };
  /** The couple turned the Ẩn nhanh button on at Setup. */
  quickHide?: boolean;
}

/** Three short steps on the table itself, the first time a couple plays. */
export const TableGuide: React.FC<TableGuideProps> = ({ onClose, measure, area, quickHide = false }) => {
  const steps = quickHide ? [...STEPS.slice(0, -1), SAFETY_WITH_HIDE] : STEPS;
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<GuideBox | null>(null);
  const guarded = useActionGuard(index);
  const step = steps[index];
  const last = index === steps.length - 1;

  const finish = () => {
    rememberTableGuide();
    onClose();
  };

  useEffect(() => {
    let active = true;
    const run = () => {
      void measure(step.anchor).then((found) => {
        if (active) setBox(found ? { x: found.x - 6, y: found.y - 6, width: found.width + 12, height: found.height + 12 } : null);
      });
    };
    run();
    // The table may still be settling (fonts, the entrance of the screen).
    const timeout = setTimeout(run, 350);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [step, measure, area.width, area.height]);

  const width = Math.min(PANEL_WIDTH, area.width - EDGE * 2);
  // Beside the box when there is room, else below or above it.
  let panel: { left: number; top?: number; bottom?: number } = { left: (area.width - width) / 2, top: area.height / 4 };
  if (box) {
    const roomLeft = box.x - EDGE;
    const roomRight = area.width - (box.x + box.width) - EDGE;
    if (roomLeft >= width + 12 && box.height > area.height / 3) {
      panel = { left: box.x - width - 12, top: Math.max(EDGE, Math.min(area.height - 220, box.y)) };
    } else if (roomRight >= width + 12 && box.height > area.height / 3) {
      panel = { left: box.x + box.width + 12, top: Math.max(EDGE, Math.min(area.height - 220, box.y)) };
    } else {
      const left = Math.max(EDGE, Math.min(area.width - width - EDGE, box.x + box.width / 2 - width / 2));
      const below = box.y + box.height / 2 < area.height / 2;
      panel = below ? { left, top: box.y + box.height + 10 } : { left, bottom: area.height - box.y + 10 };
    }
  }

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {box ? (
        <>
          <View style={[styles.dim, { left: 0, top: 0, right: 0, height: Math.max(0, box.y) }]} />
          <View style={[styles.dim, { left: 0, top: box.y + box.height, right: 0, bottom: 0 }]} />
          <View style={[styles.dim, { left: 0, top: box.y, width: Math.max(0, box.x), height: box.height }]} />
          <View style={[styles.dim, { left: box.x + box.width, top: box.y, right: 0, height: box.height }]} />
          <View pointerEvents="none" style={[styles.hole, { left: box.x, top: box.y, width: box.width, height: box.height }]} />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />
      )}
      <View style={[styles.panel, { width }, panel]}>
        <Text style={styles.count}>Hướng dẫn · {index + 1}/{steps.length}</Text>
        <Text style={styles.title} accessibilityRole="header">{step.title}</Text>
        <Text style={styles.text} accessibilityLiveRegion="polite">{step.text}</Text>
        <View style={styles.row}>
          {!last && <TableButton testID="guide-skip" variant="quiet" label="Bỏ qua" onPress={finish} style={styles.skip} />}
          <TableButton
            testID="guide-next"
            variant="primary"
            label={last ? 'Chơi thôi' : 'Tiếp'}
            icon={last ? <Check size={16} color="#171717" /> : <ArrowRight size={16} color="#171717" />}
            onPress={guarded(() => (last ? finish() : setIndex(index + 1)))}
            style={styles.next}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  hole: { position: 'absolute', borderRadius: 16, borderWidth: 2, borderColor: 'rgba(253,230,138,0.85)' },
  panel: {
    position: 'absolute',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
    backgroundColor: '#1a1115',
  },
  count: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a' },
  title: { fontFamily: FONTS.serifBold, fontSize: 18, color: '#fff', marginTop: 2 },
  text: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: '#f5f5f5', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  skip: { minHeight: 44 },
  next: { flex: 1 },
});
