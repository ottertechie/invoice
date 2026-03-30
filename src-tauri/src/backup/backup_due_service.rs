use chrono::{DateTime, Datelike, Local, NaiveTime, TimeZone, Utc, Weekday};

pub fn weekday_from_string(value: &str) -> Option<Weekday> {
    match value {
        "Monday" => Some(Weekday::Mon),
        "Tuesday" => Some(Weekday::Tue),
        "Wednesday" => Some(Weekday::Wed),
        "Thursday" => Some(Weekday::Thu),
        "Friday" => Some(Weekday::Fri),
        "Saturday" => Some(Weekday::Sat),
        "Sunday" => Some(Weekday::Sun),
        _ => None,
    }
}

pub fn backup_due(
    enabled: bool,
    day_of_week: &str,
    time_local: &str,
    last_success_utc: Option<&str>,
) -> Result<bool, String> {
    if !enabled {
        return Ok(false);
    }

    let weekday = weekday_from_string(day_of_week).ok_or("Invalid backup day of week")?;
    let trigger_time = NaiveTime::parse_from_str(time_local, "%H:%M")
        .map_err(|_| "Backup time must be HH:MM (24h)".to_string())?;

    let now = Local::now();
    if now.weekday() != weekday || now.time() < trigger_time {
        return Ok(false);
    }

    if let Some(last_success) = last_success_utc {
        let parsed = DateTime::parse_from_rfc3339(last_success)
            .map_err(|_| "Invalid last backup timestamp")?
            .with_timezone(&Utc)
            .with_timezone(&Local);

        if parsed.date_naive() == now.date_naive() {
            return Ok(false);
        }
    }

    Ok(true)
}
