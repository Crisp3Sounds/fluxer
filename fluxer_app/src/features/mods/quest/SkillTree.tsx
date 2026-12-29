// SPDX-License-Identifier: AGPL-3.0-or-later

import Progress from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {canBuySkill, SKILL_IDS, SKILLS, skillRankOf, spentSkillPoints} from '@app/features/mods/quest/Skills';
import {Button} from '@app/features/ui/button/Button';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

export const SkillTree = observer(function SkillTree() {
	const {prestige, skills} = Progress.state;
	const available = Progress.skillPointsAvailable;
	const total = Progress.skillPointsTotal;
	const spent = spentSkillPoints(skills);
	return (
		<section className={styles.card} data-flx="mods.quest.skill-tree.card">
			<div className={styles.levelNames} data-flx="mods.quest.skill-tree.heading">
				<h3 className={styles.cardTitle} data-flx="mods.quest.skill-tree.title">
					Skill tree
				</h3>
				<span className={styles.muted} data-flx="mods.quest.skill-tree.points">
					{available} of {total} points free
				</span>
			</div>
			<p className={styles.muted} data-flx="mods.quest.skill-tree.note">
				Every prestige gives 2 skill points. Skills stay when you start over, so each new life is stronger.
			</p>
			<div className={styles.skills} data-flx="mods.quest.skill-tree.list">
				{SKILL_IDS.map((id) => {
					const info = SKILLS[id];
					const rank = skillRankOf(skills, id);
					const locked = prestige < info.requiresPrestige;
					const canBuy = canBuySkill(prestige, skills, id);
					const requirement = locked ? `Needs Prestige ${info.requiresPrestige}` : `${rank} of ${info.maxRank}`;
					let actionLabel = 'Learn';
					if (rank >= info.maxRank) actionLabel = 'Max';
					else if (locked) actionLabel = 'Locked';
					return (
						<div
							key={id}
							className={clsx(styles.skill, locked && styles.locked)}
							data-flx="mods.quest.skill-tree.skill"
						>
							<span className={styles.levelText} data-flx="mods.quest.skill-tree.skill-text">
								<strong data-flx="mods.quest.skill-tree.skill-name">{info.name}</strong>
								<span className={styles.muted} data-flx="mods.quest.skill-tree.skill-hint">
									{info.hint}
								</span>
								<span className={styles.muted} data-flx="mods.quest.skill-tree.skill-rank">
									{requirement}
								</span>
							</span>
							<Button
								variant={canBuy ? 'primary' : 'secondary'}
								small
								disabled={!canBuy}
								aria-label={`Buy ${info.name} rank ${rank + 1}`}
								onClick={() => Progress.buySkill(id)}
								data-flx="mods.quest.skill-tree.button.buy"
							>
								{actionLabel}
							</Button>
						</div>
					);
				})}
			</div>
			{spent > 0 ? (
				<div className={styles.actions} data-flx="mods.quest.skill-tree.actions">
					<Button
						variant="secondary"
						small
						onClick={() => Progress.resetSkills()}
						data-flx="mods.quest.skill-tree.button.reset"
					>
						Reset skills
					</Button>
				</div>
			) : null}
		</section>
	);
});
