<?php
// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Run from the repo: docker compose exec -T php php < tests/e2e/send-contrast-mail.php
// (multipart: GreenMail 2.1.3 returns no body part for a single-part HTML mail)
// Dev only: drop one HTML mail with hard-coded colours into GreenMail (alice) for the contrast e2e.
$s = fsockopen('greenmail', 3025, $no, $err, 5) or exit("smtp: $err\n");
$say = function ($l) use ($s) { if ($l !== null) fwrite($s, "$l\r\n"); return fgets($s); };
$say(null); $say('HELO dev');
$say('MAIL FROM:<bob@atrium.test>'); $say('RCPT TO:<alice@atrium.test>'); $say('DATA');
fwrite($s, "From: Bob Durand <bob@atrium.test>\r\nTo: alice@atrium.test\r\nSubject: Contrast check\r\nDate: " . date(DATE_RFC2822) . "\r\nMessage-ID: <contrast-" . time() . "@atrium.test>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=b1\r\n\r\n--b1\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nPlain paragraph.\r\n--b1\r\nContent-Type: text/html; charset=utf-8\r\n\r\n"
	. "<p>Plain paragraph with no colour of its own.</p><p style=\"color:#333333\">Dark grey paragraph, like most newsletters.</p><a href=\"https://example.org\">A link</a>\r\n--b1--\r\n.\r\n");
echo $say(null); $say('QUIT');
