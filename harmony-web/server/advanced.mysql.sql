CREATE OR REPLACE VIEW v_category_spending AS
SELECT k.category_id, k.category_name, COUNT(x.expense_id) AS expense_count, COALESCE(SUM(x.amount),0) AS total_spent
FROM expense_categories k LEFT JOIN expenses x ON x.category_id = k.category_id
GROUP BY k.category_id, k.category_name
$$
DROP FUNCTION IF EXISTS fn_share_pct
$$
CREATE FUNCTION fn_share_pct(part DECIMAL(14,2), total DECIMAL(14,2)) RETURNS DECIMAL(5,2)
DETERMINISTIC
BEGIN
  RETURN IF(total = 0, 0, ROUND(part * 100 / total, 2));
END
$$
DROP PROCEDURE IF EXISTS sp_category_report
$$
CREATE PROCEDURE sp_category_report(IN p_category_id INT)
BEGIN
  DECLARE grand DECIMAL(14,2);
  SELECT COALESCE(SUM(total_spent), 0) INTO grand FROM v_category_spending;
  SELECT category_id, category_name, expense_count, total_spent, fn_share_pct(total_spent, grand) AS share_pct
  FROM v_category_spending
  WHERE p_category_id IS NULL OR category_id = p_category_id
  ORDER BY total_spent DESC, category_name;
END
$$
