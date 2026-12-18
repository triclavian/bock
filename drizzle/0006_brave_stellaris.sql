CREATE VIEW `teammate_history` AS 
  WITH members AS (
    SELECT contract_id, coop_id, observed_at, member.value AS sample,
      json_extract(member.value, '$.member') AS member_key,
      json_extract(member.value, '$.playerKey') AS player_key
    FROM contract_snapshots, json_each(data, '$.members') AS member
  ), links AS (
    SELECT member_key, MIN(player_key) AS player_key
    FROM members
    WHERE member_key IS NOT NULL AND player_key IS NOT NULL
    GROUP BY member_key HAVING COUNT(DISTINCT player_key) = 1
  )
  SELECT members.contract_id, members.coop_id, members.observed_at,
    members.member_key, COALESCE(members.player_key, links.player_key) AS player_key,
    json_extract(sample, '$.se') AS soul_eggs,
    json_extract(sample, '$.pe') AS prophecy_eggs,
    json_extract(sample, '$.inferredTe') AS inferred_truth_eggs,
    json_extract(sample, '$.eb') AS earnings_bonus,
    json_extract(sample, '$.artifactTiers') AS artifact_tiers,
    sample
  FROM members LEFT JOIN links ON links.member_key = members.member_key
;