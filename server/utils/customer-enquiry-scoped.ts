// Branch-restricted equivalent of the Lives CF customer enquiry.
// Customer, loan, and account records are each scoped independently.
export const scopedCustomerEnquiry = `
  SELECT c.CustomerID, cl.LDID, acc.AccountID, c.customer_type,
         c.title, c.surname, c.last_name, c.local_surename, c.local_Lastname,
         c.marital_status, c.gender, c.birth_date, n.description AS Nationality,
         l.Language AS language, j.id, j.description AS Occupation, c.officer_id,
         upper(CONVERT(nvarchar(20), c.open_date, 106)) AS Register,
         s.description AS Customer_Status, i.description AS Industry,
         sc.description AS Sector, t.description AS Target, c.country_id,
         p.KhmName AS Province, d.KhmName AS District, cm.KhmName AS Commune,
         v.EngName AS Village, c.house, c.address_1, c.address_2, c.phone,
         c.email, c.fax, c.pobox, le.legal_no, lo.FiledDisbursementsType,
         cl.principal, lo.currency_id
  FROM dbo.tblCustomers c
  LEFT JOIN dbo.sysJobs j ON c.job_id = j.id
  LEFT JOIN dbo.tblLanguages l ON c.language_id = l.LanguageID
  LEFT JOIN dbo.sysNationalities n ON c.nationality_id = n.id
  LEFT JOIN dbo.sysCustomerStatus s ON c.customer_status_id = s.id
  LEFT JOIN dbo.sysIndustries i ON c.industry_id = i.id
  LEFT JOIN dbo.sysSectors sc ON c.sector_id = sc.id
  LEFT JOIN dbo.sysTargets t ON c.target_id = t.id
  LEFT JOIN dbo.sysStateTables p ON c.province_id = p.CodeID
  LEFT JOIN dbo.sysStateTables d ON c.district_id = d.CodeID
  LEFT JOIN dbo.sysStateTables cm ON c.commune_id = cm.CodeID
  LEFT JOIN dbo.sysStateTables v ON c.village_id = v.CodeID
  LEFT JOIN (dbo.tblLDClients cl INNER JOIN dbo.tbLLDLoans lo
    ON lo.ldid = cl.ldid AND lo.branchCode IN (__ALLOWED_BRANCHES__))
    ON c.CustomerID = cl.CustomerID
  LEFT JOIN dbo.tblAccounts acc ON c.CustomerID = acc.CustomerID
    AND acc.branchCode IN (__ALLOWED_BRANCHES__)
  LEFT JOIN dbo.tblLegalInfos le ON c.CustomerID = le.customerid
  WHERE c.branchcode IN (__ALLOWED_BRANCHES__)
    AND ISNULL(c.CustomerID, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @pCustomerID + '%'
    AND ISNULL(c.title, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @ptitle + '%'
    AND ISNULL(c.surname, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @psurname + '%'
    AND ISNULL(c.last_name, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @plast_name + '%'
    AND ISNULL(c.local_surename, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @plocal_surename + '%'
    AND ISNULL(c.local_Lastname, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @plocal_Lastname + '%'
    AND ISNULL(c.marital_status, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @pmarital_status + '%'
    AND ISNULL(c.gender, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @pgender + '%'
    AND ISNULL(c.province_id, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @pProvinceCode + '%'
    AND ISNULL(REPLACE(CONVERT(nvarchar(12), c.birth_date, 103), N'/', N''), N'') COLLATE Latin1_General_BIN2 LIKE '%' + @pbirth_date COLLATE Latin1_General_BIN2 + '%'
    AND ISNULL(le.legal_no, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @plegalno + '%'
    AND ISNULL(lo.FiledDisbursementsType, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @disbursmet_type + '%'
    AND ISNULL(le.owner_name, N'') COLLATE Latin1_General_BIN2 LIKE '%' + @powner_name + '%'
`
