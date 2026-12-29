// SPDX-License-Identifier: AGPL-3.0-or-later

import {Bar} from '@app/features/mods/quest/Bar';
import Progress from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {useNow} from '@app/features/mods/quest/UseNow';
import {Button} from '@app/features/ui/button/Button';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

function bountyReward({
	xp,
	coins,
	materials,
	chests,
}: {
	xp: number;
	coins: number;
	materials: number;
	chests: number;
}): string {
	const parts = [`+${xp} XP`, `+${coins} coins`, materials > 0 && `+${materials} materials`, chests > 0 && '+1 chest'];
	return parts.filter(Boolean).join(', ');
}

export const BountyBoard = observer(function BountyBoard() {
	const now = useNow(30_000);
	const bounties = Progress.bounties(now);
	return (
		<section className={styles.card} data-flx="mods.quest.bounty-board.card">
			<h3 className={styles.cardTitle} data-flx="mods.quest.bounty-board.title">
				Bounties
			</h3>
			<p className={styles.muted} data-flx="mods.quest.bounty-board.note">
				Three daily jobs from the camp board. Each pays coins, materials and XP when you finish it.
			</p>
			{bounties.map((bounty) => {
				const ready = !bounty.isClaimed && bounty.count >= bounty.goal;
				return (
					<div
						key={bounty.id}
						className={clsx(styles.challenge, bounty.isClaimed && styles.done)}
						data-flx="mods.quest.bounty-board.bounty"
					>
						<div className={styles.levelNames} data-flx="mods.quest.bounty-board.names">
							<span data-flx="mods.quest.bounty-board.label">{bounty.label}</span>
							<span className={styles.muted} data-flx="mods.quest.bounty-board.count">
								{bounty.isClaimed ? 'Claimed' : `${bounty.count} / ${bounty.goal}`}
							</span>
						</div>
						<Bar
							label={bounty.label}
							value={bounty.isClaimed ? bounty.goal : bounty.count}
							max={bounty.goal}
							data-flx="mods.quest.bounty-board.bar"
						/>
						<div className={styles.actions} data-flx="mods.quest.bounty-board.actions">
							<span className={styles.muted} data-flx="mods.quest.bounty-board.reward">
								{bountyReward(bounty)}
							</span>
							{ready ? (
								<Button
									variant="primary"
									small
									onClick={() => Progress.claimBounty(bounty.id)}
									data-flx="mods.quest.bounty-board.button.claim"
								>
									Claim
								</Button>
							) : null}
						</div>
					</div>
				);
			})}
		</section>
	);
});
