DROP TABLE IF EXISTS `bock_import`;--> statement-breakpoint
UPDATE `progress_snapshots`
SET
	`snapshot_version` = 3,
	`data` = json_object(
		'version', 3,
		'savedAt', `data` -> '$.savedAt',
		'baseEb', `data` -> '$.baseEb',
		'se', `data` -> '$.se',
		'pe', `data` -> '$.pe',
		'te', `data` -> '$.te',
		'gold', `data` -> '$.gold',
		'geEarned', `data` -> '$.geEarned',
		'geSpent', `data` -> '$.geSpent',
		'prestiges', `data` -> '$.prestiges',
		'ships', `data` -> '$.ships',
		'completion', json(CASE
			WHEN json_extract(`data`, '$.completion') IS NOT NULL
			THEN json_object('score', `data` -> '$.completion.score')
			ELSE NULL
		END),
		'virtue', json(CASE
			WHEN json_extract(`data`, '$.virtue') IS NOT NULL
			THEN json_object(
				'shiftCount', `data` -> '$.virtue.shiftCount',
				'resets', `data` -> '$.virtue.resets',
				'lockedByEgg', `data` -> '$.virtue.lockedByEgg'
			)
			ELSE NULL
		END),
		'inventory', json(CASE
			WHEN json_extract(`data`, '$.inventory.normal') IS NOT NULL
			THEN json_object(
				'normal', json_object(
					'total', `data` -> '$.inventory.normal.total',
					'rarities', `data` -> '$.inventory.normal.rarities',
					'uniqueT4Legendary', `data` -> '$.inventory.normal.uniqueT4Legendary'
				)
			)
			ELSE NULL
		END),
		'legendaryMap', json(COALESCE(
			json_extract(`data`, '$.legendaryMap'),
			CASE
				WHEN json_type(`data`, '$.inventory.normal.byTier') = 'object'
				THEN (
					SELECT json_group_object(substr(`key`, 1, length(`key`) - 2), `value`)
					FROM json_each(`data`, '$.inventory.normal.byTier')
					WHERE `key` LIKE '%:3'
				)
				ELSE NULL
			END
		)),
		'farms', json(CASE
			WHEN json_type(`data`, '$.farms') = 'array'
			THEN (
				SELECT json_group_array(
					json_object(
						'type', json_extract(`value`, '$.type'),
						'eggId', json_extract(`value`, '$.eggId')
					)
				)
				FROM json_each(`data`, '$.farms')
			)
			ELSE NULL
		END)
	)
WHERE `snapshot_version` < 3;