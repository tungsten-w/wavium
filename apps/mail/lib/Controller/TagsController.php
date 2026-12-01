<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2021 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

namespace OCA\Mail\Controller;

use OCA\Mail\AppInfo\Application;
use OCA\Mail\Contracts\IMailManager;
use OCA\Mail\Db\TagMapper;
use OCA\Mail\Exception\ClientException;
use OCA\Mail\Http\TrapError;
use OCA\Mail\Service\AccountService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Db\DoesNotExistException;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\OpenAPI;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;

#[OpenAPI(scope: OpenAPI::SCOPE_IGNORE)]
class TagsController extends Controller {
	public function __construct(
		IRequest $request,
		private string $userId,
		private IMailManager $mailManager,
		private AccountService $accountService,
		private ?TagMapper $tags = null,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	/** Atrium (P4-1): the user's tags, for the React Mail UI (the old UI got them with the page). */
	#[NoAdminRequired]
	#[TrapError]
	public function index(): JSONResponse {
		$tags = $this->tags ?? \OCP\Server::get(TagMapper::class);
		// Atrium (V4-41): the ✅ tag exists for everyone, including the instances
		// whose accounts were added before it did.
		$tags->ensureDoneTag($this->userId);
		return new JSONResponse($tags->getAllTagsForUser($this->userId));
	}

	/**
	 * @param string $displayName
	 * @param string $color
	 *
	 * @return JSONResponse
	 * @throws ClientException
	 */
	#[NoAdminRequired]
	#[TrapError]
	public function create(string $displayName, string $color): JSONResponse {
		$this->validateDisplayName($displayName);
		$this->validateColor($color);

		$tag = $this->mailManager->createTag($displayName, $color, $this->userId);
		return new JSONResponse($tag);
	}

	/**
	 * @param int $id
	 * @param string $displayName
	 * @param string $color
	 *
	 * @return JSONResponse
	 * @throws ClientException
	 */
	#[NoAdminRequired]
	#[TrapError]
	public function update(int $id, string $displayName, string $color): JSONResponse {
		$this->validateDisplayName($displayName);
		$this->validateColor($color);

		$tag = $this->mailManager->updateTag($id, $displayName, $color, $this->userId);
		return new JSONResponse($tag);
	}
	/**
	 * @throws ClientException
	 */
	#[NoAdminRequired]
	#[TrapError]
	public function delete(int $id, int $accountId): JSONResponse {
		try {
			$accounts = $this->accountService->findByUserId($this->userId);
		} catch (DoesNotExistException $e) {
			return new JSONResponse([], Http::STATUS_FORBIDDEN);
		}
		$this->mailManager->deleteTag($id, $this->userId, $accounts);

		return new JSONResponse([$id]);
	}

	/**
	 * @throws ClientException
	 */
	private function validateDisplayName(string $displayName): void {
		if (mb_strlen($displayName) > 128) {
			throw new ClientException('The maximum length for displayName is 128');
		}
	}

	/**
	 * @throws ClientException
	 */
	private function validateColor(string $color): void {
		if (mb_strlen($color) > 9) {
			throw new ClientException('The maximum length for color is 9');
		}
	}
}
