import type Phaser from 'phaser';
import { t } from '../i18n';
import { shopItemName } from '../i18n/data';
import { saveManager } from './saveManager';

/** Entrega os prêmios de estrelas alcançados e avisa cada um (moedas ou item exclusivo). */
export function announceStarRewards(scene: Phaser.Scene): void {
  const toast = scene.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
  for (const r of saveManager.claimStarRewards()) {
    const text = 'coins' in r ? t('stars.reward.coins', { n: r.coins }) : t('stars.reward.item', { name: shopItemName(r.item.category, r.item.id, r.item.id) });
    toast?.notify?.(t('stars.reward.title', { n: r.stars }), text, 'star');
  }
}
