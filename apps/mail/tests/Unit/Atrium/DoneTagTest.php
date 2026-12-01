<?php

declare(strict_types=1);

/*
 * SPDX-FileCopyrightText: 2026 Atrium contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Mail\Tests\Unit\Atrium;

use OCA\Mail\Db\MailAccount;
use OCA\Mail\Db\Tag;
use OCA\Mail\Db\TagMapper;
use OCA\Mail\IMAP\ImapFlag;
use OCP\IDBConnection;
use OCP\Server;
use PHPUnit\Framework\TestCase;

/**
 * The ✅ tag (V4-41): "dealt with, nothing left to do".
 *
 * It is one of Mail's own tags -- an IMAP keyword, so a phone sees the same tick
 * -- and deliberately not a sixth word read off the classification: no question
 * a classifier answers can tell whether a mail has been dealt with.
 *
 * It is created on demand, because createDefaultTags() only ever runs when a
 * mail account is added: on this instance, whose accounts are older than the
 * tag, a migration-free path is the only one that reaches them.
 */
class DoneTagTest extends TestCase {
	private TagMapper $tags;
	private IDBConnection $db;
	private string $user;

	protected function setUp(): void {
		parent::setUp();
		$this->tags = Server::get(TagMapper::class);
		$this->db = Server::get(IDBConnection::class);
		$this->user = 'atrium-test-' . bin2hex(random_bytes(4));
	}

	protected function tearDown(): void {
		$ids = $this->db->executeQuery('SELECT id FROM *PREFIX*mail_tags WHERE user_id = ?', [$this->user])->fetchAll(\PDO::FETCH_COLUMN);
		foreach ($ids as $id) {
			$this->db->executeStatement('DELETE FROM *PREFIX*mail_message_tags WHERE tag_id = ?', [(int)$id]);
		}
		$this->db->executeStatement('DELETE FROM *PREFIX*mail_tags WHERE user_id = ?', [$this->user]);
		parent::tearDown();
	}

	public function testTheTagIsCreatedWithItsNameAndAColour(): void {
		$tag = $this->tags->ensureDoneTag($this->user);

		self::assertSame(Tag::LABEL_DONE, $tag->getImapLabel());
		self::assertSame('✅', $tag->getDisplayName());
		self::assertTrue($tag->getIsDefaultTag());
		// A tag with no colour is a chip drawn white on white (V4-35).
		self::assertFalse(TagMapper::hasNoColor($tag->getColor()));
		self::assertSame(TagMapper::DONE_COLOR, $tag->getColor());
	}

	/** Called on every tag list and before every tick: it must not pile up rows. */
	public function testAskingAgainReturnsTheSameRow(): void {
		$first = $this->tags->ensureDoneTag($this->user);
		$again = $this->tags->ensureDoneTag($this->user);

		self::assertSame($first->getId(), $again->getId());
		self::assertCount(1, $this->tags->getAllTagsForUser($this->user));
	}

	/** A new account gets it with the five Thunderbird-style defaults. */
	public function testANewAccountGetsIt(): void {
		$account = new MailAccount();
		$account->setUserId($this->user);
		$account->setEmail('done@test.invalid');
		$this->tags->createDefaultTags($account);

		$labels = array_map(static fn (Tag $t) => $t->getImapLabel(), $this->tags->getAllTagsForUser($this->user));
		self::assertContains(Tag::LABEL_DONE, $labels);
		foreach (['$label1', '$label2', '$label3', '$label4', '$label5'] as $label) {
			self::assertContains($label, $labels);
		}
		// And a second account on the same user adds nothing.
		$this->tags->createDefaultTags($account);
		self::assertCount(6, $this->tags->getAllTagsForUser($this->user));
	}

	/**
	 * The keyword is ASCII on purpose. ImapFlag::create() encodes to UTF7-IMAP
	 * and then lowercases, which mangles the base64 of anything non-ASCII -- so
	 * "✅" typed in the Tags dialog would reach the mail server broken. $done is
	 * what "Done" produces, so the tick and the word are the same tag.
	 */
	public function testTheKeywordIsWhatTypingDoneWouldHaveProduced(): void {
		self::assertSame(Tag::LABEL_DONE, Server::get(ImapFlag::class)->create('Done'));
		self::assertSame('$done', Tag::LABEL_DONE);
		self::assertNotSame(Tag::LABEL_DONE, Server::get(ImapFlag::class)->create('✅'));
	}
}
